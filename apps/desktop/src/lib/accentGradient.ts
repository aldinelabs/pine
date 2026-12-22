/**
 * The lightness and chroma of Gradient ASCII's own colours: its defaults
 * (#1e3fd8, #f6f8ff, #a5d8ff, #38bdf8) for dark mode and its demo's lighter
 * set (#4f8ff7, #e8f0ff, #b4d0ff, #7cb4fb) for light mode, where the dark
 * one turns murky. An accent gives them its hue.
 */
const STOPS = {
  dark: [
    { lightness: 0.463, chroma: 0.233 },
    { lightness: 0.98, chroma: 0.01 },
    { lightness: 0.86, chroma: 0.076 },
    { lightness: 0.754, chroma: 0.139 },
  ],
  light: [
    { lightness: 0.658, chroma: 0.169 },
    { lightness: 0.954, chroma: 0.022 },
    { lightness: 0.853, chroma: 0.073 },
    { lightness: 0.76, chroma: 0.119 },
  ],
} as const;

/**
 * How much of that chroma is shown, so the gradient stays a background. On
 * white, less than this looks dirty.
 */
const SATURATION = { dark: 0.66, light: 0.85 } as const;

/**
 * The lightness of the strongest light colour by hue, after the demo's light
 * sets (rose, amber, yellow, teal, blue): at the blue's, warm hues turn brown and
 * yellow olive. Between two hues it is mixed.
 */
const STRONGEST_LIGHT = [
  [14, 0.71],
  [70, 0.79],
  [92, 0.86],
  [115, 0.86],
  [150, 0.79],
  [182, 0.785],
  [262, 0.658],
  [300, 0.67],
  [374, 0.71],
] as const;

function strongestLight(hue: number): number {
  const turned = (((hue - 14) % 360) + 360) % 360;
  const at = turned + 14;
  const next = STRONGEST_LIGHT.findIndex(([stop]) => stop > at);
  const [from, start] = STRONGEST_LIGHT[next - 1];
  const [to, end] = STRONGEST_LIGHT[next];
  return start + ((end - start) * (at - from)) / (to - from);
}

/** Raises the light colours with the strongest; the palest stays. */
function lightnessAt(lightness: number, hue: number): number {
  const strongest = STOPS.light[0].lightness;
  const palest = STOPS.light[1].lightness;
  const share = (palest - lightness) / (palest - strongest);
  return palest - share * (palest - strongestLight(hue));
}

function oklchToLinearRgb(
  lightness: number,
  chroma: number,
  hue: number,
): number[] {
  const a = chroma * Math.cos((hue * Math.PI) / 180);
  const b = chroma * Math.sin((hue * Math.PI) / 180);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

const inGamut = (rgb: number[]) =>
  rgb.every((value) => value >= -0.0005 && value <= 1.0005);

function toHex(rgb: number[]): string {
  const channels = rgb.map((value) => {
    const linear = Math.min(1, Math.max(0, value));
    const encoded =
      linear <= 0.0031308
        ? linear * 12.92
        : 1.055 * linear ** (1 / 2.4) - 0.055;
    return Math.round(encoded * 255)
      .toString(16)
      .padStart(2, "0");
  });
  return `#${channels.join("")}`;
}

/**
 * The gradient for an accent, given as the browser computes it:
 * `oklch(L C H)`. A stop too vivid for sRGB at this hue gives up chroma, so
 * it keeps its hue and lightness; a grey accent gives greys.
 */
export function accentGradient(
  accent: string,
  colorScheme: keyof typeof STOPS,
): string[] {
  const [, accentChroma = 0, hue = 0] = (
    /^oklch\(([^/)]+)/.exec(accent)?.[1].trim().split(/\s+/) ?? []
  ).map((part) => Number.parseFloat(part) || 0);
  const isGrey = accentChroma <= 0.001;
  return STOPS[colorScheme].map((stop) => {
    const lightness =
      colorScheme === "light" && !isGrey
        ? lightnessAt(stop.lightness, hue)
        : stop.lightness;
    let low = 0;
    let high = isGrey ? 0 : stop.chroma;
    if (!inGamut(oklchToLinearRgb(lightness, high, hue))) {
      for (let step = 0; step < 12; step += 1) {
        const middle = (low + high) / 2;
        if (inGamut(oklchToLinearRgb(lightness, middle, hue))) low = middle;
        else high = middle;
      }
      high = low;
    }
    return toHex(
      oklchToLinearRgb(lightness, high * SATURATION[colorScheme], hue),
    );
  });
}
