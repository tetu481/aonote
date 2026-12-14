export const PREVIEW_WRAP_MODES = ["fixed", "edge", "none"] as const;
export type PreviewWrapMode = (typeof PREVIEW_WRAP_MODES)[number];
export type PreviewWrap = { mode: PreviewWrapMode; width: number };

const STORAGE_KEY = "aonote:preview-wrap:v1";
const DEFAULT_PREVIEW_WRAP: PreviewWrap = { mode: "fixed", width: 800 };

export function isPreviewWrapWidth(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

export function readStoredPreviewWrap(): PreviewWrap {
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null") as Partial<PreviewWrap> | null;
    const mode = PREVIEW_WRAP_MODES.find((option) => option === saved?.mode);
    return {
      mode: mode ?? DEFAULT_PREVIEW_WRAP.mode,
      width: isPreviewWrapWidth(saved?.width) ? saved.width : DEFAULT_PREVIEW_WRAP.width,
    };
  } catch {
    return DEFAULT_PREVIEW_WRAP;
  }
}

export function persistPreviewWrap(wrap: PreviewWrap) {
  try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(wrap)); }
  catch { /* Keep the preference for this session if storage is unavailable. */ }
}
