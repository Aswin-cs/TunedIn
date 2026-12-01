export interface PosterPalette {
  primaryRgb: string;
  secondaryRgb: string;
  tertiaryRgb: string;
  primaryHex: string;
  secondaryHex: string;
  tertiaryHex: string;
}

const DEFAULT_PALETTE: PosterPalette = {
  primaryRgb: "255, 184, 109",
  secondaryRgb: "232, 140, 43",
  tertiaryRgb: "255, 220, 189",
  primaryHex: "#ffb86d",
  secondaryHex: "#e88c2b",
  tertiaryHex: "#ffdcbd",
};

const paletteCache = new Map<string, PosterPalette>();

function hexToRgbTuple(hex?: string): [number, number, number] | null {
  if (!hex) return null;
  const clean = hex.replace("#", "").trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return [r, g, b];
  } else if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return [r, g, b];
  }
  return null;
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function rgbDistance(a: [number, number, number], b: [number, number, number]): number {
  return Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);
}

function getSaturation(r: number, g: number, b: number): number {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  if (max === min) return 0;
  const l = (max + min) / 2;
  const d = max - min;
  return l > 0.5 ? d / (2 - max - min) : d / (max + min);
}

/**
 * Ensures extracted colors look luminous and pleasant in a light-studio gradient backdrop
 * without turning muddy or washed out.
 */
function tuneForBackdrop(rgb: [number, number, number]): [number, number, number] {
  const [r, g, b] = rgb;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  // Lift very dark colors slightly so they glow instead of looking muddy on light canvas
  if (lum < 0.22) {
    const lift = 55;
    return [Math.min(255, r + lift), Math.min(255, g + lift), Math.min(255, b + lift)];
  }
  return rgb;
}

export function buildFallbackPalette(
  fallbackPrimary?: string,
  fallbackSecondary?: string
): PosterPalette {
  const p = hexToRgbTuple(fallbackPrimary);
  const s = hexToRgbTuple(fallbackSecondary);
  if (!p && !s) return DEFAULT_PALETTE;

  const primary = p || s || [255, 184, 109];
  const secondary = s || p || [232, 140, 43];
  const tertiary: [number, number, number] = [
    Math.round((primary[0] + secondary[0] + 255) / 3),
    Math.round((primary[1] + secondary[1] + 255) / 3),
    Math.round((primary[2] + secondary[2] + 255) / 3),
  ];

  return {
    primaryRgb: primary.join(", "),
    secondaryRgb: secondary.join(", "),
    tertiaryRgb: tertiary.join(", "),
    primaryHex: rgbToHex(...primary),
    secondaryHex: rgbToHex(...secondary),
    tertiaryHex: rgbToHex(...tertiary),
  };
}

/**
 * Extracts 3 dominant vibrant colors from a song poster image using an offscreen canvas.
 * Falls back gracefully if the image is missing or blocked by CORS.
 */
export async function extractPosterColors(
  imageUrl?: string | null,
  fallbackPrimary?: string,
  fallbackSecondary?: string
): Promise<PosterPalette> {
  const fallback = buildFallbackPalette(fallbackPrimary, fallbackSecondary);

  if (typeof window === "undefined" || !imageUrl) {
    return fallback;
  }

  const cached = paletteCache.get(imageUrl);
  if (cached) {
    return cached;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";

    const timeout = window.setTimeout(() => {
      resolve(fallback);
    }, 4000);

    img.onload = () => {
      window.clearTimeout(timeout);
      try {
        const size = 32;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) {
          resolve(fallback);
          return;
        }

        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        interface Bucket {
          rSum: number;
          gSum: number;
          bSum: number;
          count: number;
          satSum: number;
        }

        const buckets = new Map<string, Bucket>();
        const step = 24;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];

          if (a < 128) continue;

          // Skip near-pure white and near-pure black pixels
          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          if (max > 245 && min > 235) continue;
          if (max < 18) continue;

          const sat = getSaturation(r, g, b);
          const key = `${Math.floor(r / step)}-${Math.floor(g / step)}-${Math.floor(b / step)}`;
          const existing = buckets.get(key);
          if (existing) {
            existing.rSum += r;
            existing.gSum += g;
            existing.bSum += b;
            existing.count += 1;
            existing.satSum += sat;
          } else {
            buckets.set(key, { rSum: r, gSum: g, bSum: b, count: 1, satSum: sat });
          }
        }

        if (buckets.size === 0) {
          resolve(fallback);
          return;
        }

        const scored = Array.from(buckets.values())
          .map((b) => {
            const avgR = Math.round(b.rSum / b.count);
            const avgG = Math.round(b.gSum / b.count);
            const avgB = Math.round(b.bSum / b.count);
            const avgSat = b.satSum / b.count;
            // Favor vibrant colors that also cover meaningful area
            const score = b.count * (0.35 + avgSat * 2.2);
            return { rgb: [avgR, avgG, avgB] as [number, number, number], score };
          })
          .sort((a, b) => b.score - a.score);

        const picked: [number, number, number][] = [];
        for (const candidate of scored) {
          if (picked.length === 0) {
            picked.push(candidate.rgb);
          } else if (picked.every((p) => rgbDistance(p, candidate.rgb) > 52)) {
            picked.push(candidate.rgb);
          }
          if (picked.length >= 3) break;
        }

        // Fill remaining slots if poster is monochromatic
        if (picked.length === 1) {
          const [r, g, b] = picked[0];
          picked.push([Math.min(255, r + 40), Math.min(255, g + 30), Math.min(255, b + 20)]);
          picked.push([Math.max(0, r - 35), Math.max(0, g - 25), Math.max(0, b - 15)]);
        } else if (picked.length === 2) {
          const [r1, g1, b1] = picked[0];
          const [r2, g2, b2] = picked[1];
          picked.push([
            Math.round((r1 + r2) / 2),
            Math.round((g1 + g2) / 2),
            Math.round((b1 + b2) / 2),
          ]);
        }

        const c1 = tuneForBackdrop(picked[0]);
        const c2 = tuneForBackdrop(picked[1]);
        const c3 = tuneForBackdrop(picked[2]);

        const palette: PosterPalette = {
          primaryRgb: c1.join(", "),
          secondaryRgb: c2.join(", "),
          tertiaryRgb: c3.join(", "),
          primaryHex: rgbToHex(...c1),
          secondaryHex: rgbToHex(...c2),
          tertiaryHex: rgbToHex(...c3),
        };

        paletteCache.set(imageUrl, palette);
        resolve(palette);
      } catch {
        resolve(fallback);
      }
    };

    img.onerror = () => {
      window.clearTimeout(timeout);
      resolve(fallback);
    };

    img.src = imageUrl;
  });
}
