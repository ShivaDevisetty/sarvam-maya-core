"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { AppIcon } from "@/components/icons/AppIcon";

export interface DestinationItem {
  displayName: string;
  lat?: number;
  lng?: number;
  country?: string;
}

export interface DestinationPickerProps {
  value?: string;
  onSelect: (destination: DestinationItem) => void;
  placeholder?: string;
  className?: string;
  autoFocus?: boolean;
}

interface GeocodeApiResponse {
  cached?: boolean;
  data?: Array<{
    displayName: string;
    latitude: number | null;
    longitude: number | null;
    country: string | null;
  }>;
  results?: Array<{
    displayName: string;
    latitude: number | null;
    longitude: number | null;
    country: string | null;
  }>;
}

const STORAGE_KEY = "maya_recent_destinations";
const MAX_RECENTS = 5;

export function DestinationPicker({
  value = "",
  onSelect,
  placeholder = "Search destination (e.g. Kyoto, Yosemite, Paris)…",
  className = "",
  autoFocus = false,
}: DestinationPickerProps) {
  const [query, setQuery] = useState(value);
  const [results, setResults] = useState<DestinationItem[]>([]);
  const [isCached, setIsCached] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [recentDestinations, setRecentDestinations] = useState<DestinationItem[]>([]);
  const [selectedIndex, setSelectedIndex] = useState<number>(-1);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const debounceTimer = useRef<number | undefined>(undefined);

  // Sync external value
  useEffect(() => {
    if (value !== undefined) {
      setQuery(value);
    }
  }, [value]);

  // Load recent destinations from localStorage on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          setRecentDestinations(parsed.slice(0, MAX_RECENTS));
        }
      }
    } catch {
      // Storage unavailable or invalid JSON
    }
  }, []);

  // Save selection to localStorage
  const saveToRecents = useCallback((dest: DestinationItem) => {
    if (typeof window === "undefined") return;
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      const existing: DestinationItem[] = stored ? JSON.parse(stored) : [];
      const filtered = existing.filter(
        (item) => item.displayName.toLowerCase() !== dest.displayName.toLowerCase()
      );
      const updated = [dest, ...filtered].slice(0, MAX_RECENTS);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      setRecentDestinations(updated);
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Debounced search querying /api/geocode/search
  const searchDestinations = useCallback((searchQuery: string) => {
    window.clearTimeout(debounceTimer.current);
    const trimmed = searchQuery.trim();

    if (trimmed.length < 2) {
      setResults([]);
      setIsCached(false);
      setLoading(false);
      setIsOpen(false);
      return;
    }

    setLoading(true);
    debounceTimer.current = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/geocode/search?q=${encodeURIComponent(trimmed)}`);
        if (!res.ok) {
          setResults([]);
          setLoading(false);
          return;
        }

        const json: GeocodeApiResponse = await res.json();
        const rawItems = json.data || json.results || [];
        const formatted: DestinationItem[] = rawItems.map((item) => ({
          displayName: item.displayName,
          lat: item.latitude !== null ? item.latitude : undefined,
          lng: item.longitude !== null ? item.longitude : undefined,
          country: item.country || undefined,
        }));

        setResults(formatted);
        setIsCached(!!json.cached);
        setIsOpen(formatted.length > 0);
        setSelectedIndex(-1);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 300);
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setQuery(val);
    searchDestinations(val);
  };

  const handleSelect = (dest: DestinationItem) => {
    const primaryName = dest.displayName.split(",")[0]?.trim() || dest.displayName;
    setQuery(primaryName);
    setIsOpen(false);
    saveToRecents(dest);
    onSelect(dest);
  };

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen || results.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1 < results.length ? prev + 1 : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 >= 0 ? prev - 1 : results.length - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (selectedIndex >= 0 && selectedIndex < results.length) {
        handleSelect(results[selectedIndex]);
      }
    } else if (e.key === "Escape") {
      setIsOpen(false);
    }
  };

  // Click outside listener
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  return (
    <div ref={containerRef} className={`relative flex flex-col gap-1.5 ${className}`}>
      {/* Search Input Box */}
      <div className="relative flex items-center">
        <div className="pointer-events-none absolute start-3 flex items-center text-muted">
          <AppIcon name="location" size={16} />
        </div>

        <input
          type="text"
          value={query}
          onChange={handleInputChange}
          onFocus={() => {
            if (results.length > 0) setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          autoFocus={autoFocus}
          placeholder={placeholder}
          aria-label="Destination"
          aria-autocomplete="list"
          aria-expanded={isOpen}
          className="h-10 w-full rounded-2xl border border-line bg-surface-muted ps-9 pe-9 text-sm text-fg outline-none transition-all placeholder:text-muted focus:border-accent focus:bg-surface"
        />

        <div className="absolute end-3 flex items-center gap-1">
          {loading ? (
            <div className="animate-spin text-muted">
              <AppIcon name="refresh" size={14} />
            </div>
          ) : query ? (
            <button
              type="button"
              aria-label="Clear destination input"
              onClick={() => {
                setQuery("");
                setResults([]);
                setIsOpen(false);
              }}
              className="text-muted hover:text-fg"
            >
              <AppIcon name="close" size={14} />
            </button>
          ) : null}
        </div>
      </div>

      {/* Autocomplete Dropdown List */}
      {isOpen && results.length > 0 && (
        <div className="absolute top-[44px] z-50 w-full overflow-hidden rounded-2xl border border-line bg-surface p-1 shadow-xl">
          <div className="max-h-60 overflow-y-auto divide-y divide-line">
            {results.map((dest, idx) => {
              const primaryName = dest.displayName.split(",")[0]?.trim() || dest.displayName;
              const secondaryDetails = dest.displayName.includes(",")
                ? dest.displayName.substring(dest.displayName.indexOf(",") + 1).trim()
                : dest.country || "";
              const isSelected = idx === selectedIndex;

              return (
                <button
                  key={`${dest.displayName}-${idx}`}
                  type="button"
                  onClick={() => handleSelect(dest)}
                  className={`flex w-full items-center justify-between gap-3 p-2.5 text-start transition-colors ${
                    isSelected ? "bg-container text-on-container" : "hover:bg-surface-muted text-fg"
                  }`}
                >
                  <div className="flex items-center gap-2.5 overflow-hidden">
                    <span className="shrink-0 text-muted">
                      <AppIcon name="location" size={15} />
                    </span>
                    <div className="flex flex-col truncate">
                      <span className="font-semibold text-sm truncate">{primaryName}</span>
                      {secondaryDetails && (
                        <span className="text-xs text-muted truncate">{secondaryDetails}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {isCached && (
                      <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-medium text-accent">
                        Cached
                      </span>
                    )}
                    {dest.country && (
                      <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[10px] font-medium text-muted">
                        {dest.country}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Recent Destinations Horizontal Chip Row */}
      {recentDestinations.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pt-0.5 no-scrollbar">
          <span className="text-[11px] font-medium text-muted shrink-0">Recent:</span>
          <div className="flex flex-wrap items-center gap-1.5">
            {recentDestinations.map((recent, i) => {
              const shortName = recent.displayName.split(",")[0]?.trim() || recent.displayName;
              return (
                <button
                  key={`recent-${i}-${shortName}`}
                  type="button"
                  onClick={() => handleSelect(recent)}
                  className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-2.5 py-1 text-xs font-medium text-fg transition-colors hover:bg-container hover:text-on-container"
                  title={recent.displayName}
                >
                  <AppIcon name="location" size={12} className="text-muted" />
                  <span>{shortName}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
