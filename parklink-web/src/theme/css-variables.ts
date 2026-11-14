import { darkPalette, lightPalette, marketingLightOverrides, radii, type Palette } from "./palette";

/** Palette key -> CSS custom property, e.g. `amberOnInk` -> `--amber-on-ink`. */
const toCustomProperty = (key: string) => `--${key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;

const declarations = (palette: Partial<Palette>) =>
  Object.entries(palette)
    .map(([key, value]) => `${toCustomProperty(key)}:${value};`)
    .join("");

const radiusDeclarations = `--radius-sm:${radii.sm}px;--radius-md:${radii.md}px;--radius-lg:${radii.lg}px;`;

/**
 * The theme's CSS variables for both modes. Rendered once in the root layout so Tailwind
 * classes (`bg-paper`, `text-text-dim`, ...) resolve to the same values Ant Design uses.
 */
export const themeCssVariables =
  `:root{${declarations(lightPalette)}${radiusDeclarations}color-scheme:light;}` +
  `.dark{${declarations(darkPalette)}color-scheme:dark;}` +
  `:root:not(.dark) .marketing{${declarations(marketingLightOverrides)}}`;
