export const HOME_PREFERENCES_KEY = "aonote:home:v1";
const OPENED_LIMIT = 24;

type OpenedNote = { id: string; openedAt: number };
export type HomePreferences = { visited: boolean; pinned: string[]; opened: OpenedNote[] };
export const EMPTY_HOME_PREFERENCES: HomePreferences = { visited: false, pinned: [], opened: [] };

function isOpenedNote(value: unknown): value is OpenedNote {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<OpenedNote>;
  return typeof item.id === "string" && Boolean(item.id)
    && typeof item.openedAt === "number" && item.openedAt > 0 && item.openedAt <= Date.now();
}

export function readHomePreferences(): HomePreferences | null {
  try {
    const raw = window.localStorage.getItem(HOME_PREFERENCES_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<HomePreferences> | null;
    if (!data || typeof data.visited !== "boolean") return null;
    return {
      visited: data.visited,
      pinned: Array.isArray(data.pinned)
        ? [...new Set(data.pinned.filter((id) => typeof id === "string" && id))] : [],
      opened: Array.isArray(data.opened) ? data.opened.filter(isOpenedNote).slice(0, OPENED_LIMIT) : [],
    };
  } catch {
    return null;
  }
}

export function persistHomePreferences(preferences: HomePreferences) {
  try { window.localStorage.setItem(HOME_PREFERENCES_KEY, JSON.stringify(preferences)); }
  catch { /* Keep settings in memory when storage is unavailable. */ }
}

export function recordOpenedNote(preferences: HomePreferences, id: string): HomePreferences {
  return {
    ...preferences,
    visited: true,
    opened: [{ id, openedAt: Date.now() }, ...preferences.opened.filter((item) => item.id !== id)].slice(0, OPENED_LIMIT),
  };
}
