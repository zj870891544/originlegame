#!/usr/bin/env python3
"""Build the solver's independent country-boundary distance model, plus
country geometry metadata (src/data/country-geo.ts) and normalized SVG
silhouettes (public/data/silhouettes.json).

Use a temporary environment; the website has no Python/runtime GIS dependency:
  python3 -m venv /tmp/originle-solver-venv
  /tmp/originle-solver-venv/bin/pip install numpy==2.4.4 scipy==1.17.1 shapely==2.1.2
  /tmp/originle-solver-venv/bin/python scripts/build-solver-distances.py

Optional: --source /path/to/the/pinned.geojson --report /path/to/report.json --geo-only
The downloaded or cached source must have the pinned SHA-256 below. Natural
Earth's data is public domain: https://www.naturalearthdata.com/about/terms-of-use/

Each polygon ring is sampled along great-circle segments at <=2 km intervals.
The matrix stores the nearest spherical distance between these boundary
samples, rounded to kilometres. Intersecting country geometries have distance
zero. Sampling adds at most one spacing interval to the distance between the
model's continuous rings; map generalization and footprint choices are separate
errors. This is not the official game's distance matrix or a capital-distance
model. No puzzle, answer, guest, database or current date is an input.
"""

import argparse
import hashlib
import json
import math
from pathlib import Path
import re
import urllib.request

import numpy as np
from scipy.spatial import cKDTree
from shapely import make_valid, transform as shp_transform
from shapely.geometry import Polygon, shape
from shapely.prepared import prep


SOURCE_COMMIT = "f1890d9f152c896d250a77557a5751a93d494776"
SOURCE_URL = f"https://raw.githubusercontent.com/nvkelso/natural-earth-vector/{SOURCE_COMMIT}/geojson/ne_10m_admin_0_countries.geojson"
SOURCE_SHA256 = "239eec57ac17f100a11e2536cffc56752c318b50ae765b0918ff7aab4ce8f255"
SOURCE_PAGE = "https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-0-countries/"
LICENSE_URL = "https://www.naturalearthdata.com/about/terms-of-use/"
EARTH_RADIUS_KM = 6371.0088
SAMPLE_SPACING_KM = 2

# ISO_A2_EH has multiple features for these codes. Choose the primary country
# feature, retaining every polygon inside it. Separately listed dependencies,
# leases and disputed islands are not silently merged into a sovereign country.
PRIMARY_ADM0 = {"AU": "AUS", "BR": "BRA", "FR": "FRA", "KZ": "KAZ"}

# Primary landmass / core archipelago bounding filters (lon_min, lat_min, lon_max, lat_max)
# in unwrapped coordinates so distant overseas territories or tiny remote rocks do not
# distort silhouettes or representative centroids. Total areaKm2 still uses all polygons.
MAINLAND_FILTERS = {
    "AG": (-62.0, 16.9, -61.6, 17.8),    # Antigua & Barbuda (excludes Redonda rock)
    "AU": (112.0, -44.5, 155.0, -10.0),  # Mainland Australia + Tasmania (excludes Macquarie)
    "BR": (-75.0, -34.5, -34.0, 6.0),    # Mainland Brazil (excludes remote Atlantic rocks)
    "CL": (-76.5, -56.5, -66.0, -17.0),  # Mainland Chile + Tierra del Fuego (excludes Easter Is.)
    "CR": (-86.2, 7.8, -82.4, 11.4),     # Mainland Costa Rica (excludes Cocos Is.)
    "EC": (-82.0, -5.5, -75.0, 2.0),     # Mainland Ecuador (excludes Galapagos)
    "ES": (-10.0, 35.5, 5.0, 44.0),      # Mainland Spain + Balearics (excludes Canary Is.)
    "FJ": (176.8, -20.0, 182.2, -15.8),  # Viti Levu, Vanua Levu & core archipelago (excludes Rotuma)
    "FR": (-6.0, 41.0, 10.5, 51.5),      # Metropolitan France + Corsica
    "GB": (-9.0, 49.5, 2.5, 61.5),       # Great Britain, NI & islands (excludes Rockall)
    "GQ": (8.2, 0.7, 11.6, 4.0),         # Rio Muni + Bioko (excludes Annobon)
    "IN": (68.0, 6.5, 98.0, 37.5),       # Mainland India + islands
    "JP": (122.5, 24.0, 146.5, 46.0),    # Main islands + Okinawa (excludes Minamitorishima)
    "KR": (125.0, 33.0, 130.2, 39.0),    # Mainland South Korea + Jeju
    "MU": (57.0, -20.7, 58.0, -19.8),    # Main island of Mauritius (excludes Rodrigues/Agalega)
    "MX": (-118.5, 14.0, -86.0, 33.0),   # Mainland Mexico + Baja
    "NL": (3.0, 50.5, 7.5, 54.0),        # European Netherlands (excludes Caribbean municipalities)
    "NO": (4.0, 57.5, 32.0, 72.0),       # Mainland Norway (excludes Bouvet & Svalbard)
    "NZ": (165.0, -48.0, 179.5, -34.0),  # North, South & Stewart Islands
    "PT": (-10.0, 36.5, -6.0, 42.5),     # Mainland Portugal (excludes Azores/Madeira)
    "US": (-126.0, 24.0, -66.0, 50.0),   # Contiguous 48 states for crisp recognizable silhouette
    "VE": (-74.0, 0.5, -59.5, 12.8),     # Mainland Venezuela + Margarita (excludes Isla de Aves)
    "ZA": (16.0, -35.5, 33.5, -22.0),    # Mainland South Africa (excludes Prince Edward Is.)
}


def polygon_rings(geometry):
    if geometry["type"] == "Polygon":
        yield from geometry["coordinates"]
    elif geometry["type"] == "MultiPolygon":
        for polygon in geometry["coordinates"]:
            yield from polygon
    else:
        raise ValueError(f"Unsupported country geometry: {geometry['type']}")


def boundary_samples(geometry):
    chunks = []
    for ring in polygon_rings(geometry):
        radians = np.deg2rad(np.asarray(ring, dtype=float)[:, :2])
        lon, lat = radians[:, 0], radians[:, 1]
        xyz = np.column_stack((np.cos(lat) * np.cos(lon), np.cos(lat) * np.sin(lon), np.sin(lat)))
        chunks.append(xyz[:-1])
        angles = np.arccos(np.clip(np.sum(xyz[:-1] * xyz[1:], axis=1), -1, 1))
        steps = np.maximum(1, np.ceil(angles * EARTH_RADIUS_KM / SAMPLE_SPACING_KM).astype(int))
        for index in np.nonzero(steps > 1)[0]:
            angle = angles[index]
            fractions = np.arange(1, steps[index], dtype=float) / steps[index]
            # Spherical interpolation handles islands on both sides of the date line.
            left = np.sin((1 - fractions) * angle) / math.sin(angle)
            right = np.sin(fractions * angle) / math.sin(angle)
            chunks.append(left[:, None] * xyz[index] + right[:, None] * xyz[index + 1])
    result = np.unique(np.vstack(chunks), axis=0)
    if not len(result):
        raise ValueError("A country has no boundary samples")
    return result


def extract_polygons(geometry):
    if geometry.geom_type == "Polygon":
        return [geometry]
    if hasattr(geometry, "geoms"):
        return [g for g in geometry.geoms if g.geom_type == "Polygon" and not g.is_empty]
    return []


def geodesic_ring_area_km2(coords):
    """Spherical excess area (Chamberlain & Duquette) in square kilometers."""
    if len(coords) < 4:
        return 0.0
    total = 0.0
    for i in range(len(coords) - 1):
        lon1, lat1 = math.radians(coords[i][0]), math.radians(coords[i][1])
        lon2, lat2 = math.radians(coords[i + 1][0]), math.radians(coords[i + 1][1])
        total += (lon2 - lon1) * (2.0 + math.sin(lat1) + math.sin(lat2))
    return abs(total) * (EARTH_RADIUS_KM * EARTH_RADIUS_KM) / 2.0


def polygon_area_km2(poly):
    area = geodesic_ring_area_km2(list(poly.exterior.coords))
    for hole in poly.interiors:
        area -= geodesic_ring_area_km2(list(hole.coords))
    return max(0.0, area)


def unwrap_antimeridian(polys):
    xs = [p.bounds[0] for p in polys] + [p.bounds[2] for p in polys]
    span_raw = max(xs) - min(xs)
    if span_raw <= 180.0:
        return polys
    shifted = [
        shp_transform(
            p,
            lambda coords: np.column_stack(
                (np.where(coords[:, 0] < 0.0, coords[:, 0] + 360.0, coords[:, 0]), coords[:, 1])
            ),
        )
        for p in polys
    ]
    sxs = [p.bounds[0] for p in shifted] + [p.bounds[2] for p in shifted]
    if (max(sxs) - min(sxs)) < span_raw:
        return shifted
    return polys


def select_primary_polygons(code, raw_polys):
    polys = unwrap_antimeridian(raw_polys)
    if code in MAINLAND_FILTERS:
        fx0, fy0, fx1, fy1 = MAINLAND_FILTERS[code]
        kept = []
        for p in polys:
            pt = p.representative_point()
            if fx0 <= pt.x <= fx1 and fy0 <= pt.y <= fy1:
                kept.append(p)
        if kept:
            return kept
    return polys


def primary_centroid(code, raw_polys):
    """Representative centroid (lat, lng) of the primary landmass, rounded to 3 decimals."""
    polys = select_primary_polygons(code, raw_polys)
    weighted = [(polygon_area_km2(p), p) for p in polys]
    weighted.sort(key=lambda item: -item[0])
    total = sum(a for a, _ in weighted)
    if total <= 0:
        pt = weighted[0][1].representative_point()
        lng, lat = pt.x, pt.y
    elif weighted[0][0] >= total * 0.65:
        # Single dominant landmass: use its centroid (snapped inside if concave like Croatia/Vietnam)
        main = weighted[0][1]
        c = main.centroid
        if main.contains(c):
            lng, lat = c.x, c.y
        else:
            pt = main.representative_point()
            lng, lat = pt.x, pt.y
    else:
        # Multi-island country: area-weighted centroid of primary archipelago
        lng = sum(a * p.centroid.x for a, p in weighted) / total
        lat = sum(a * p.centroid.y for a, p in weighted) / total
    if lng > 180.0:
        lng -= 360.0
    if lng < -180.0:
        lng += 360.0
    return round(float(lat), 3), round(float(lng), 3)


def fmt_coord(value):
    s = f"{value:.1f}"
    if s == "-0.0":
        s = "0.0"
    if s.endswith(".0"):
        s = s[:-2]
    return s


def build_silhouette(code, raw_polys):
    """Build normalized 0 0 100 100 SVG path with 6px padding and cosine-lat aspect correction."""
    polys = select_primary_polygons(code, raw_polys)
    bounds = [p.bounds for p in polys]
    min_lon = min(b[0] for b in bounds)
    min_lat = min(b[1] for b in bounds)
    max_lon = max(b[2] for b in bounds)
    max_lat = max(b[3] for b in bounds)
    mid_lon = (min_lon + max_lon) / 2.0
    mid_lat = (min_lat + max_lat) / 2.0
    cos_lat = max(0.15, math.cos(math.radians(mid_lat)))

    proj_polys = [
        shp_transform(
            p,
            lambda coords, ml=mid_lon, cl=cos_lat: np.column_stack(((coords[:, 0] - ml) * cl, -coords[:, 1])),
        )
        for p in polys
    ]
    pbounds = [p.bounds for p in proj_polys]
    px0 = min(b[0] for b in pbounds)
    py0 = min(b[1] for b in pbounds)
    px1 = max(b[2] for b in pbounds)
    py1 = max(b[3] for b in pbounds)
    pw = max(1e-9, px1 - px0)
    ph = max(1e-9, py1 - py0)
    pad = 6.0
    inner = 100.0 - 2.0 * pad
    scale = inner / max(pw, ph)
    ox = (100.0 - pw * scale) / 2.0
    oy = (100.0 - ph * scale) / 2.0

    norm_polys = []
    for p in proj_polys:
        np_poly = shp_transform(
            p,
            lambda coords, x0=px0, y0=py0, sc=scale, dx=ox, dy=oy: np.column_stack(
                ((coords[:, 0] - x0) * sc + dx, (coords[:, 1] - y0) * sc + dy)
            ),
        )
        norm_polys.append((np_poly.area, np_poly))
    norm_polys.sort(key=lambda item: -item[0])

    total_vb_area = sum(a for a, _ in norm_polys)
    max_dim = max(max(p.bounds[2] - p.bounds[0], p.bounds[3] - p.bounds[1]) for _, p in norm_polys)
    is_tiny_atoll_chain = max_dim < 10.0 and len(norm_polys) >= 4

    selected = []
    if is_tiny_atoll_chain:
        # Atoll nations (Maldives, Kiribati, Marshall Islands, Tuvalu, Micronesia, Seychelles):
        # keep the top visible atolls and gently expand sub-pixel dots so they read cleanly on screen.
        for _, p in norm_polys[:24]:
            bx0, by0, bx1, by1 = p.bounds
            dim = max(bx1 - bx0, by1 - by0)
            if dim < 1.8:
                c = p.centroid
                r = 0.95
                # Octagonal/diamond micro-island marker centered at exact atoll position
                p = Polygon(
                    [
                        (c.x, c.y - r),
                        (c.x + r * 0.7, c.y - r * 0.7),
                        (c.x + r, c.y),
                        (c.x + r * 0.7, c.y + r * 0.7),
                        (c.x, c.y + r),
                        (c.x - r * 0.7, c.y + r * 0.7),
                        (c.x - r, c.y),
                        (c.x - r * 0.7, c.y - r * 0.7),
                    ]
                )
            selected.append(p)
    else:
        for idx, (area, p) in enumerate(norm_polys):
            bx0, by0, bx1, by1 = p.bounds
            dim = max(bx1 - bx0, by1 - by0)
            if idx == 0:
                selected.append(p)
            elif dim >= 1.2 and area >= total_vb_area * 0.0008:
                selected.append(p)
            elif len(selected) < 20 and dim >= 0.8 and area >= total_vb_area * 0.003:
                selected.append(p)
            if len(selected) >= 32:
                break

    def encode_with_tolerance(tol):
        parts = []
        for p in selected:
            sp = p.simplify(tol, preserve_topology=True)
            rings = [sp.exterior] + [r for r in sp.interiors if Polygon(r).area >= 4.0]
            for ring in rings:
                coords = list(ring.coords)[:-1]
                if len(coords) < 3:
                    coords = list(p.exterior.coords)[:-1]
                if len(coords) < 3:
                    continue
                pts = [f"{fmt_coord(x)} {fmt_coord(y)}" for x, y in coords]
                parts.append("M" + pts[0] + "L" + "L".join(pts[1:]) + "Z")
        return "".join(parts)

    base_tol = 0.45 if len(selected) > 5 else 0.38
    d = encode_with_tolerance(base_tol)
    for bump in (0.65, 0.9, 1.2, 1.6):
        if len(d) <= 3600:
            break
        d = encode_with_tolerance(bump)

    if not d:
        raise ValueError(f"Empty silhouette path for {code}")
    return {"vb": "0 0 100 100", "d": d}


def load_features(source_bytes, countries):
    source = json.loads(source_bytes)
    by_code = {}
    for feature in source["features"]:
        by_code.setdefault(feature["properties"]["ISO_A2_EH"], []).append(feature)

    features, geometries = [], []
    for country in countries:
        code = country["code"]
        matches = by_code.get(code, [])
        if code in PRIMARY_ADM0:
            matches = [f for f in matches if f["properties"]["ADM0_A3"] == PRIMARY_ADM0[code]]
        if len(matches) != 1:
            raise ValueError(f"Expected exactly one primary feature for {code}, got {len(matches)}")
        feature = matches[0]
        geometry = shape(feature["geometry"])
        repaired = not geometry.is_valid
        if repaired:
            geometry = make_valid(geometry)
        features.append((feature, repaired))
        geometries.append(geometry)
    return features, geometries


def build(source_bytes, countries):
    features, geometries = load_features(source_bytes, countries)
    samples, prepared, feature_records = [], [], []
    for country, (feature, repaired), geometry in zip(countries, features, geometries):
        code = country["code"]
        prepared.append(prep(geometry))
        samples.append(boundary_samples(feature["geometry"]))
        feature_records.append(
            {
                "code": code,
                "adm0": feature["properties"]["ADM0_A3"],
                "sourceName": feature["properties"]["ADMIN"],
                "sampleCount": len(samples[-1]),
                "topologyRepairedForIntersection": repaired,
            }
        )

    trees = [cKDTree(points) for points in samples]
    rows = []
    for index, points in enumerate(samples):
        row = []
        for other in range(index + 1, len(samples)):
            if prepared[index].intersects(geometries[other]):
                distance = 0
            else:
                # Query the smaller cloud; chord distance is monotone with the
                # shortest great-circle distance on the sphere, including at 180°.
                query, tree = (points, trees[other]) if len(points) <= len(samples[other]) else (samples[other], trees[index])
                chord = float(np.min(tree.query(query, k=1, workers=1)[0]))
                distance = round(2 * EARTH_RADIUS_KM * math.asin(min(1, chord / 2)))
            row.append(distance)
        rows.append(row)
        if index % 10 == 0 or index == len(samples) - 1:
            print(f"Built {index + 1}/{len(samples)} country rows", flush=True)
    return rows, feature_records, geometries


def read_existing_distance_rows(path, expected_codes):
    text = path.read_text()
    codes = json.loads(re.search(r"SOLVER_CODES = (\[.+?\]) as const", text).group(1))
    if codes != expected_codes:
        raise ValueError("Existing solver-distances.ts codes do not match countries.ts")
    rows = [json.loads(r) for r in re.findall(r"^  (\[.*\]),?$", text, re.MULTILINE)]
    if len(rows) != len(expected_codes):
        raise ValueError("Existing solver-distances.ts row count mismatch")
    return rows


def neighbors_from_matrix(codes, rows):
    n = len(codes)
    adj = {code: [] for code in codes}
    for i in range(n):
        row = rows[i]
        for offset, dist in enumerate(row):
            if dist == 0:
                j = i + 1 + offset
                adj[codes[i]].append(codes[j])
                adj[codes[j]].append(codes[i])
    return {code: sorted(nbrs) for code, nbrs in adj.items()}


def write_geo_and_silhouettes(countries, geometries, rows, geo_output, silhouettes_output):
    codes = [c["code"] for c in countries]
    neighbors_map = neighbors_from_matrix(codes, rows)
    geo_entries = {}
    silhouettes = {}
    for country, geometry in zip(countries, geometries):
        code = country["code"]
        raw_polys = extract_polygons(geometry)
        if not raw_polys:
            raise ValueError(f"No polygon geometry for {code}")
        total_area = sum(polygon_area_km2(p) for p in raw_polys)
        area_km2 = max(1, round(total_area))
        lat, lng = primary_centroid(code, raw_polys)
        geo_entries[code] = {
            "code": code,
            "lat": lat,
            "lng": lng,
            "areaKm2": area_km2,
            "neighbors": neighbors_map[code],
        }
        silhouettes[code] = build_silhouette(code, raw_polys)

    geo_lines = [
        "/**",
        " * Generated by scripts/build-solver-distances.py — do not edit by hand.",
        " * Natural Earth v5.1.2 (public domain), 1:10m primary country polygons.",
        " * Representative primary-landmass centroids, spherical area (km²), and",
        " * zero-distance border neighbors matching solver-distances.ts.",
        " */",
        "export interface CountryGeo {",
        "  code: string;",
        "  lat: number;",
        "  lng: number;",
        "  areaKm2: number;",
        "  neighbors: string[];",
        "}",
        "",
        "export const COUNTRY_GEO: Record<string, CountryGeo> = {",
    ]
    for code in codes:
        geo_lines.append(f"  {code}: {json.dumps(geo_entries[code], separators=(',', ':'))},")
    geo_lines.append("};")
    geo_lines.append("")
    geo_output.parent.mkdir(parents=True, exist_ok=True)
    geo_output.write_text("\n".join(geo_lines))

    silhouettes_output.parent.mkdir(parents=True, exist_ok=True)
    silhouettes_bytes = json.dumps(silhouettes, separators=(",", ":")).encode()
    silhouettes_output.write_bytes(silhouettes_bytes)
    print(f"Wrote {geo_output}: {len(geo_entries)} countries", flush=True)
    print(f"Wrote {silhouettes_output}: {len(silhouettes)} silhouettes, {len(silhouettes_bytes)} bytes", flush=True)


def main():
    repo = Path(__file__).resolve().parent.parent
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path)
    parser.add_argument("--report", type=Path)
    parser.add_argument("--output", type=Path, default=repo / "src/data/solver-distances.ts")
    parser.add_argument("--geo-output", type=Path, default=repo / "src/data/country-geo.ts")
    parser.add_argument("--silhouettes-output", type=Path, default=repo / "public/data/silhouettes.json")
    parser.add_argument("--geo-only", action="store_true", help="Skip recomputing distance matrix and reuse existing solver-distances.ts")
    args = parser.parse_args()
    data = args.source.read_bytes() if args.source else urllib.request.urlopen(SOURCE_URL, timeout=90).read()
    if hashlib.sha256(data).hexdigest() != SOURCE_SHA256:
        raise ValueError("Source hash differs from the reviewed Natural Earth data")
    countries_text = (repo / "src/data/countries.ts").read_text()
    countries = [json.loads(row) for row in re.findall(r"^  (\{.+\}),?$", countries_text, re.MULTILINE)]
    if len(countries) != 197 or len({c["code"] for c in countries}) != 197:
        raise ValueError("The solver requires all 197 current guess-country codes")
    codes = [c["code"] for c in countries]

    if args.geo_only:
        _, geometries = load_features(data, countries)
        rows = read_existing_distance_rows(args.output, codes)
        write_geo_and_silhouettes(countries, geometries, rows, args.geo_output, args.silhouettes_output)
        return

    rows, features, geometries = build(data, countries)
    values = [value for row in rows for value in row]
    if len(values) != 197 * 196 // 2 or any(not 0 <= value <= math.pi * EARTH_RADIUS_KM for value in values):
        raise ValueError("Invalid model matrix")
    metadata = {"version": "5.1.2", "sourceUrl": SOURCE_URL, "sourcePage": SOURCE_PAGE, "sourceCommit": SOURCE_COMMIT, "sourceSha256": SOURCE_SHA256, "license": "Public domain", "licenseUrl": LICENSE_URL, "countryCount": len(codes), "sampleSpacingKm": SAMPLE_SPACING_KM, "earthRadiusKm": EARTH_RADIUS_KM, "matrixSha256": hashlib.sha256(json.dumps(rows, separators=(",", ":")).encode()).hexdigest()}
    content = "/**\n * Generated by scripts/build-solver-distances.py.\n * Natural Earth v5.1.2 (public domain), 1:10m primary country polygons.\n * Approximate spherical boundary distances; not official game values or capital distances.\n * Rows hold the upper triangle: row i, offset j-i-1 is the distance for i < j.\n */\n"
    content += "export const SOLVER_DATA_META = " + json.dumps(metadata, separators=(",", ":")) + " as const;\n\n"
    content += "export const SOLVER_CODES = " + json.dumps(codes, separators=(",", ":")) + " as const;\n\n"
    content += "export const SOLVER_DISTANCE_ROWS: readonly (readonly number[])[] = [\n"
    content += "\n".join("  " + json.dumps(row, separators=(",", ":")) + "," for row in rows)
    content += "\n];\n"
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(content)
    write_geo_and_silhouettes(countries, geometries, rows, args.geo_output, args.silhouettes_output)
    if args.report:
        args.report.parent.mkdir(parents=True, exist_ok=True)
        args.report.write_text(json.dumps({"metadata": metadata, "features": features, "pairs": len(values), "zeroPairs": sum(v == 0 for v in values), "positivePairs": sum(v > 0 for v in values), "maximumKm": max(values), "minimumPositiveKm": min(v for v in values if v > 0), "sourceBytes": len(data), "outputBytes": len(content.encode()), "footprintPolicy": "Primary Natural Earth country feature per ISO_A2_EH; retain all its parts, omit separately listed dependencies, leases and disputed islands."}, indent=2) + "\n")
    print(f"Wrote {args.output}: {len(codes)} countries, {len(values)} distances, {len(content.encode())} bytes", flush=True)


if __name__ == "__main__":
    main()
