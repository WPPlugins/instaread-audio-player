// Parse #RRGGBB / #RGB / rgb()/rgba() into {r,g,b}. Returns null on unparseable.
export function parseColorToRgb(
  input: string | undefined | null,
): { r: number; g: number; b: number } | null {
  if (!input) return null;
  const s = String(input).trim();

  const hexMatch = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hexMatch) {
    let hex = hexMatch[1];
    if (hex.length === 3) {
      hex = hex
        .split("")
        .map((c) => c + c)
        .join("");
    }
    return {
      r: parseInt(hex.slice(0, 2), 16),
      g: parseInt(hex.slice(2, 4), 16),
      b: parseInt(hex.slice(4, 6), 16),
    };
  }

  const rgbMatch = s.match(
    /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/i,
  );
  if (rgbMatch) {
    return {
      r: Math.min(255, parseInt(rgbMatch[1], 10)),
      g: Math.min(255, parseInt(rgbMatch[2], 10)),
      b: Math.min(255, parseInt(rgbMatch[3], 10)),
    };
  }
  return null;
}

// Suggested lighter shade of the primary brand color, used for the waveform
// (initial + unplayed). Returns an opaque #RRGGBB so it works inside
// <input type="color"> (which rejects rgba()). Alpha-blends the primary
// against white at `alpha` strength — visually equivalent to the rgba()
// tint used in Studio when rendered on a white background, but stored as
// a plain hex for round-tripping through the color picker.
//
// Default alpha is 0.5: 0.3 reads as washed-out gray for dark primaries
// (e.g. #053199 → #B4C1E0, barely distinguishable), 0.5 keeps the hue
// recognizable while still clearly "lighter than primary."
export function suggestWaveformTint(
  primary: string | undefined | null,
  alpha = 0.5,
): string | null {
  const rgb = parseColorToRgb(primary);
  if (!rgb) return null;
  const blend = (c: number) =>
    Math.round(c * alpha + 255 * (1 - alpha))
      .toString(16)
      .padStart(2, "0");
  return `#${blend(rgb.r)}${blend(rgb.g)}${blend(rgb.b)}`.toUpperCase();
}

// Hard-coded defaults shipped in the form's initial state.
// Used to decide whether the user has "customized" the waveform colors —
// if they still match a default OR a previously-derived tint of the old
// primary, we're free to auto-update them when primary changes.
export const WAVEFORM_PLAYED_DEFAULT = "#000000";
export const WAVEFORM_UNPLAYED_DEFAULT = "#6B7280";

// Returns true when `current` is either empty, matches a known default,
// or equals the suggested tint for `previousPrimary` — i.e. the user
// hasn't deliberately overridden it.
export function isAutoFillable(
  current: string | undefined | null,
  previousPrimary: string | undefined | null,
): boolean {
  if (!current || current.trim() === "") return true;
  const norm = (s: string) => s.replace(/\s+/g, "").toLowerCase();
  const c = norm(current);
  if (c === norm(WAVEFORM_PLAYED_DEFAULT)) return true;
  if (c === norm(WAVEFORM_UNPLAYED_DEFAULT)) return true;
  const prevTint = suggestWaveformTint(previousPrimary);
  if (prevTint && c === norm(prevTint)) return true;
  return false;
}
