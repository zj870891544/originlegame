"use client";

import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { COUNTRY_ROWS } from "@/data/countries";
import type { Country } from "@/lib/countries";

interface CountryAutocompleteProps {
  /** Label shown above or announced to screen readers. */
  label: string;
  hideLabel?: boolean;
  placeholder?: string;
  /** Currently selected country code (optional controlled value). */
  value?: string;
  /** Country codes excluded from suggestions (e.g. already guessed). */
  excludedCodes?: ReadonlySet<string>;
  /** Optional subset of country codes allowed (if provided, restricts choices). */
  allowedCodes?: ReadonlySet<string>;
  /** Called immediately when user picks a country from the list or hits Enter. */
  onSelect: (code: string) => void;
  /** Whether to clear the input automatically after selecting (great for guessing loops). */
  clearOnSelect?: boolean;
  /** Disable input while finished or loading. */
  disabled?: boolean;
  /** Label for optional inline submit button (omit to select directly on click/Enter). */
  submitLabel?: string;
  autoFocus?: boolean;
}

const COMMON_ALIASES: Record<string, string[]> = {
  US: ["usa", "america", "united states of america", "u.s.", "u.s.a."],
  GB: ["uk", "britain", "great britain", "england", "u.k."],
  AE: ["uae", "emirates"],
  CD: ["drc", "democratic republic of the congo", "congo-kinshasa", "zaire"],
  CG: ["congo-brazzaville", "congo"],
  CI: ["ivory coast", "cote divoire"],
  CZ: ["czech republic"],
  TR: ["turkey"],
  MM: ["burma"],
  SZ: ["swaziland"],
  MK: ["macedonia"],
  NL: ["holland"],
  KR: ["republic of korea", "korea"],
  KP: ["dprk"],
  CV: ["cabo verde"],
  TL: ["east timor"],
  VA: ["vatican", "holy see"],
  PS: ["palestinian territories"],
  TW: ["chinese taipei", "formosa"],
  RU: ["russian federation"],
  VN: ["viet nam"],
  LA: ["lao"],
  SY: ["syrian arab republic"],
  IR: ["persia"],
  BO: ["plurinational state of bolivia"],
  TZ: ["united republic of tanzania"],
  FM: ["federated states of micronesia"],
  VC: ["st vincent", "saint vincent"],
  KN: ["st kitts", "saint kitts"],
  LC: ["st lucia", "saint lucia"],
  ST: ["sao tome"],
  BA: ["bosnia"],
  TT: ["trinidad"],
  AG: ["antigua"],
  PG: ["png"],
  NZ: ["aotearoa"],
};

interface SearchableCountry {
  country: Country;
  normName: string;
  normCode: string;
  normAliases: string[];
}

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’‘ʼ`&]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

const SEARCH_INDEX: readonly SearchableCountry[] = [...COUNTRY_ROWS]
  .sort((a, b) => a.name.localeCompare(b.name))
  .map((country) => ({
    country,
    normName: normalize(country.name),
    normCode: country.code.toLowerCase(),
    normAliases: (COMMON_ALIASES[country.code] ?? []).map(normalize),
  }));

/**
 * Accessible, fast mobile-friendly country combobox with accent-insensitive
 * matching, common aliases (USA/UK/Turkey/Ivory Coast/etc.), and keyboard navigation.
 */
export function CountryAutocomplete({
  label,
  hideLabel = false,
  placeholder = "Type a country name…",
  value = "",
  excludedCodes,
  allowedCodes,
  onSelect,
  clearOnSelect = true,
  disabled = false,
  submitLabel,
  autoFocus = false,
}: CountryAutocompleteProps) {
  const baseId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const initialName = useMemo(() => {
    if (!value) return "";
    return SEARCH_INDEX.find((item) => item.country.code === value)?.country.name ?? "";
  }, [value]);

  const [query, setQuery] = useState(initialName);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [pendingCode, setPendingCode] = useState<string>(value);

  const matches = useMemo(() => {
    const q = normalize(query);
    const available = SEARCH_INDEX.filter((item) => {
      if (excludedCodes?.has(item.country.code)) return false;
      if (allowedCodes && !allowedCodes.has(item.country.code)) return false;
      return true;
    });

    if (!q) return available.slice(0, 10);

    const exact: SearchableCountry[] = [];
    const prefix: SearchableCountry[] = [];
    const wordStart: SearchableCountry[] = [];
    const contains: SearchableCountry[] = [];

    for (const item of available) {
      if (
        item.normName === q ||
        item.normCode === q ||
        item.normAliases.some((alias) => alias === q)
      ) {
        exact.push(item);
      } else if (
        item.normName.startsWith(q) ||
        item.normAliases.some((alias) => alias.startsWith(q))
      ) {
        prefix.push(item);
      } else if (
        item.normName.split(" ").some((word) => word.startsWith(q)) ||
        item.normAliases.some((alias) => alias.includes(q))
      ) {
        wordStart.push(item);
      } else if (item.normName.includes(q)) {
        contains.push(item);
      }
    }

    return [...exact, ...prefix, ...wordStart, ...contains].slice(0, 10);
  }, [query, excludedCodes, allowedCodes]);

  const safeActiveIndex =
    matches.length === 0 ? -1 : Math.min(activeIndex, matches.length - 1);

  const commitCountry = (country: Country) => {
    if (submitLabel) {
      setQuery(country.name);
      setPendingCode(country.code);
      setOpen(false);
      return;
    }
    onSelect(country.code);
    setPendingCode(clearOnSelect ? "" : country.code);
    setQuery(clearOnSelect ? "" : country.name);
    setOpen(false);
    setActiveIndex(0);
  };

  const handleSubmitButton = () => {
    if (disabled) return;
    if (pendingCode && !excludedCodes?.has(pendingCode)) {
      onSelect(pendingCode);
      if (clearOnSelect) {
        setQuery("");
        setPendingCode("");
      }
      setOpen(false);
      return;
    }
    const q = normalize(query);
    if (!q || matches.length === 0) return;
    const top = matches[Math.max(0, safeActiveIndex)] ?? matches[0];
    if (top) {
      onSelect(top.country.code);
      if (clearOnSelect) {
        setQuery("");
        setPendingCode("");
      } else {
        setQuery(top.country.name);
        setPendingCode(top.country.code);
      }
      setOpen(false);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((prev) =>
        matches.length === 0 ? 0 : (prev + 1) % matches.length,
      );
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((prev) =>
        matches.length === 0 ? 0 : (prev - 1 + matches.length) % matches.length,
      );
    } else if (event.key === "Escape") {
      setOpen(false);
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (open && safeActiveIndex >= 0 && matches[safeActiveIndex]) {
        const picked = matches[safeActiveIndex].country;
        if (submitLabel) {
          onSelect(picked.code);
          if (clearOnSelect) {
            setQuery("");
            setPendingCode("");
          } else {
            setQuery(picked.name);
            setPendingCode(picked.code);
          }
          setOpen(false);
        } else {
          commitCountry(picked);
        }
      } else if (submitLabel) {
        handleSubmitButton();
      } else if (matches.length === 1) {
        commitCountry(matches[0].country);
      }
    }
  };

  const listboxId = `${baseId}-listbox`;
  const inputId = `${baseId}-input`;
  const activeOptionId =
    open && safeActiveIndex >= 0 && matches[safeActiveIndex]
      ? `${baseId}-opt-${matches[safeActiveIndex].country.code}`
      : undefined;

  return (
    <div className="w-full min-w-0">
      <label
        htmlFor={inputId}
        className={hideLabel ? "sr-only" : "mb-1.5 block text-sm font-semibold"}
      >
        {label}
      </label>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
        <div className="relative min-w-0 flex-1">
          <input
            ref={inputRef}
            id={inputId}
            type="text"
            role="combobox"
            aria-expanded={open}
            aria-controls={listboxId}
            aria-activedescendant={activeOptionId}
            aria-autocomplete="list"
            autoComplete="off"
            spellCheck={false}
            autoFocus={autoFocus}
            disabled={disabled}
            placeholder={placeholder}
            value={query}
            onFocus={() => setOpen(true)}
            onBlur={() => {
              // Allow mousedown on option before closing
              window.setTimeout(() => setOpen(false), 120);
            }}
            onChange={(event) => {
              setQuery(event.target.value);
              setPendingCode("");
              setOpen(true);
              setActiveIndex(0);
            }}
            onKeyDown={handleKeyDown}
            className="min-h-11 w-full rounded-md border-[1.5px] border-rule bg-card py-2 pl-3.5 pr-9 text-base text-ink placeholder:text-ink-soft/75 focus:border-teal focus:outline-none disabled:opacity-60"
          />
          {query && !disabled ? (
            <button
              type="button"
              aria-label="Clear search"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                setQuery("");
                setPendingCode("");
                setActiveIndex(0);
                setOpen(true);
                inputRef.current?.focus();
              }}
              className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-sm font-bold text-ink-soft hover:bg-paper-deep hover:text-ink"
            >
              ×
            </button>
          ) : null}

          {open && !disabled ? (
            <ul
              id={listboxId}
              role="listbox"
              aria-label={label}
              className="absolute left-0 right-0 top-[calc(100%+4px)] z-30 max-h-64 overflow-y-auto rounded-md border border-rule bg-card py-1 shadow-lg"
            >
              {matches.length === 0 ? (
                <li className="px-3.5 py-2.5 text-sm muted">
                  No matching countries left.
                </li>
              ) : (
                matches.map((item, idx) => {
                  const isActive = idx === safeActiveIndex;
                  return (
                    <li
                      key={item.country.code}
                      id={`${baseId}-opt-${item.country.code}`}
                      role="option"
                      aria-selected={isActive}
                      onMouseDown={(event) => {
                        event.preventDefault();
                        commitCountry(item.country);
                      }}
                      onMouseEnter={() => setActiveIndex(idx)}
                      className={[
                        "flex min-h-10 cursor-pointer items-center justify-between gap-2 px-3.5 py-2 text-sm transition-colors",
                        isActive ? "bg-teal-wash text-ink" : "text-ink hover:bg-paper",
                      ].join(" ")}
                    >
                      <span className="flex min-w-0 items-center gap-2 font-semibold">
                        <span aria-hidden="true" className="text-lg leading-none">
                          {item.country.flag}
                        </span>
                        <span className="truncate">{item.country.name}</span>
                      </span>
                      <span className="shrink-0 text-xs muted">
                        {item.country.continent}
                      </span>
                    </li>
                  );
                })
              )}
            </ul>
          ) : null}
        </div>

        {submitLabel ? (
          <button
            type="button"
            disabled={disabled || (!pendingCode && (!query.trim() || matches.length === 0))}
            onClick={handleSubmitButton}
            className="btn btn-primary shrink-0 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitLabel}
          </button>
        ) : null}
      </div>
    </div>
  );
}
