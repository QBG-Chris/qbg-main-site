import type { CSSProperties } from "react";

const saturation = 0.85;
const lightness = 0.46;

/** The bar's color at a hue from 0 to 360, with the label color the booking site would put on it. */
export function accentFromHue(hue: number) {
  const channels = [0, 8, 4].map((offset) => {
    const position = (offset + hue / 30) % 12;
    const channel = lightness - saturation * lightness * Math.max(-1, Math.min(position - 3, 9 - position, 1));
    return Math.round(channel * 255);
  });
  const [red, green, blue] = channels.map((value) => {
    const channel = value / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance = red * 0.2126 + green * 0.7152 + blue * 0.0722;

  return {
    color: `#${channels.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`,
    // Whichever stands out more, the same rule as the booking site's theme.ts.
    label: (luminance + 0.05) / 0.05 >= 1.05 / (luminance + 0.05) ? "#000000" : "#ffffff",
  };
}

// The ends are inset by half the thumb, so the color under its center is the one chosen.
const inset = "0.9375rem";
const stops = Array.from({ length: 25 }, (_, index) => accentFromHue(index * 15).color);
export const spectrum = `linear-gradient(to right, ${stops[0]} ${inset}, ${stops.slice(1, -1).join(", ")}, ${stops[24]} calc(100% - ${inset}))`;
const hueNames = ["Red", "Orange", "Yellow", "Lime", "Green", "Mint", "Cyan", "Sky blue", "Blue", "Violet", "Magenta", "Pink"];

export default function AccentColorBar({ hue, onChange }: { hue: number; onChange: (hue: number) => void }) {
  return (
    <input
      type="range"
      min={0}
      max={360}
      value={hue}
      onChange={(event) => onChange(event.currentTarget.valueAsNumber)}
      aria-label="Accent color"
      aria-valuetext={hueNames[Math.round(hue / 30) % 12]}
      className="blendiq-color-bar"
      style={{ "--bar": spectrum, "--thumb": accentFromHue(hue).color } as CSSProperties}
    />
  );
}
