"use client";

import { useState } from "react";
import { GeoGridTraitSolver } from "./GeoGridTraitSolver";
import { TravleRouteSolver } from "./TravleRouteSolver";
import { UniversalDistanceSolver } from "./UniversalDistanceSolver";

type HubTab = "distance" | "route" | "traits";

const TABS: ReadonlyArray<{ id: HubTab; label: string; subtitle: string }> = [
  { id: "distance", label: "Distance & Compass", subtitle: "Globle, Worldle & Originle" },
  { id: "route", label: "Border Route", subtitle: "Travle shortest path" },
  { id: "traits", label: "GeoGrid & Traits", subtitle: "GeoGrid & Countryle" },
];

export function SolverHubLauncher() {
  const [tab, setTab] = useState<HubTab>("distance");

  return (
    <section aria-label="Quick interactive solver launcher">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="segments" role="group" aria-label="Choose a solver mode">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={tab === item.id}
              onClick={() => setTab(item.id)}
              className="segment text-sm"
            >
              {item.label}
            </button>
          ))}
        </div>
        <p className="text-sm muted">
          {TABS.find((t) => t.id === tab)?.subtitle}
        </p>
      </div>

      {tab === "distance" && <UniversalDistanceSolver preset="worldle" />}
      {tab === "route" && <TravleRouteSolver />}
      {tab === "traits" && <GeoGridTraitSolver />}
    </section>
  );
}
