"use client";

import { useCallback, useSyncExternalStore } from "react";

export const NOTIFICATION_TYPE_FILTERS = [
  "vote",
  "reply",
  "mention",
  "follow",
  "resteem",
] as const;

export type NotificationTypeKey = (typeof NOTIFICATION_TYPE_FILTERS)[number];
export type NotificationSortOrder = "newest" | "oldest";

export interface NotificationFilters {
  /** Empty array means "all types". */
  types: NotificationTypeKey[];
  sort: NotificationSortOrder;
  unreadOnly: boolean;
}

const STORAGE_KEY = "steempro:notifications:filters";

const DEFAULT_FILTERS: NotificationFilters = {
  types: [],
  sort: "newest",
  unreadOnly: false,
};

function isTypeKey(value: unknown): value is NotificationTypeKey {
  return (
    typeof value === "string" &&
    (NOTIFICATION_TYPE_FILTERS as readonly string[]).includes(value)
  );
}

function normalizeTypes(value: unknown): NotificationTypeKey[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter(isTypeKey))];
}

function readStoredFilters(): NotificationFilters | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<NotificationFilters> & {
      /** Older versions stored a single type. */
      type?: unknown;
    };

    return {
      // `type: "all"` from the old shape maps to the empty selection.
      types:
        parsed.types !== undefined
          ? normalizeTypes(parsed.types)
          : normalizeTypes(parsed.type === "all" ? [] : [parsed.type]),
      sort:
        parsed.sort === "oldest" || parsed.sort === "newest"
          ? parsed.sort
          : DEFAULT_FILTERS.sort,
      unreadOnly:
        typeof parsed.unreadOnly === "boolean"
          ? parsed.unreadOnly
          : DEFAULT_FILTERS.unreadOnly,
    };
  } catch {
    /* Storage can be unavailable (private mode); fall back to defaults. */
    return null;
  }
}

/*
 * A tiny module-level store keeps every mounted notification list (page tab
 * and navbar popup) on the same filter, and writes changes straight through to
 * localStorage. useSyncExternalStore is used instead of state-in-an-effect so
 * the server snapshot stays deterministic and React handles the hydration
 * swap itself.
 */
let cachedFilters: NotificationFilters | null = null;
const listeners = new Set<() => void>();

function getSnapshot(): NotificationFilters {
  if (!cachedFilters) {
    cachedFilters = readStoredFilters() ?? DEFAULT_FILTERS;
  }
  return cachedFilters;
}

function getServerSnapshot(): NotificationFilters {
  return DEFAULT_FILTERS;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function writeFilters(next: NotificationFilters) {
  cachedFilters = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* Ignore quota or privacy-mode failures. */
  }
  listeners.forEach((listener) => listener());
}

const emptySubscribe = () => () => {};

/**
 * Notification list preferences that survive reloads. `hydrated` flips after
 * the first client render so callers can defer their first fetch until the
 * remembered filters are available (avoiding a wasted default request).
 */
export function useNotificationFilters() {
  const filters = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );
  const hydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const updateFilters = useCallback((patch: Partial<NotificationFilters>) => {
    writeFilters({ ...getSnapshot(), ...patch });
  }, []);

  const toggleType = useCallback((type: NotificationTypeKey) => {
    const current = getSnapshot().types;
    const types = current.includes(type)
      ? current.filter((value) => value !== type)
      : [...current, type];
    writeFilters({ ...getSnapshot(), types });
  }, []);

  return { ...filters, updateFilters, toggleType, hydrated };
}
