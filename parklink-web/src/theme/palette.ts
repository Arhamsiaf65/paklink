/**
 * PakLink colour palette: the single source of truth for every colour in the app.
 *
 * Teal carries the brand (navigation, primary actions, links and the "you are here" state),
 * navy is the text and ink colour, and soft mint is used for banners and washes. Amber, green,
 * red and blue are status tones only. Dashboards sit on a faint cool tint so white cards read
 * as distinct surfaces; the public site sits on white.
 *
 * Both the CSS variables Tailwind reads (see css-variables.ts) and the Ant Design
 * theme tokens (see antd-theme.ts) are generated from these values, so the two
 * component systems can never drift apart.
 */
export interface Palette {
  /** Page background and the slightly darker band used for table headers / hovers. */
  paper: string;
  paperDim: string;
  /** Raised surfaces: cards, sidebar, header, modals. */
  card: string;
  line: string;
  lineSoft: string;

  text: string;
  textDim: string;
  /** Still 4.5:1 on paper, paper-dim and card. */
  textFaint: string;

  /** Brand green used for primary buttons, links and selected states. */
  primary: string;
  primaryHover: string;
  primaryActive: string;
  /** Tinted background for icon tiles, tags and selected rows. */
  primarySoft: string;
  /** Green that reads as text (4.5:1) on paper and card. */
  primaryText: string;

  /**
   * "Ink" is the high-contrast inverse surface. It flips with the theme (dark in light
   * mode, light in dark mode) because `text-ink` is also used for strong text.
   */
  ink: string;
  inkSoft: string;
  inkLine: string;
  onInk: string;
  onInkDim: string;

  /** Dark green hero banner; stays dark in both themes. */
  bannerFrom: string;
  bannerTo: string;
  onBanner: string;
  onBannerDim: string;

  amber: string;
  amberDeep: string;
  /** Text placed on an amber fill. */
  amberInk: string;
  /** Amber that reads as text: 4.5:1 for body copy, 3:1 for large display type. */
  amberText: string;
  amberDisplay: string;
  /** Amber text on an ink surface (which flips per theme). */
  amberOnInk: string;
  amberOnInkDisplay: string;

  /**
   * Yellow-green: the bridge between the brand green and the warm amber of the hero photo,
   * used for the hero's call to action and highlights.
   */
  leaf: string;
  leafHover: string;
  /** Text on a leaf fill (7:1). */
  leafInk: string;
  /** Leaf that reads as text (4.5:1+) on paper and on the hero photo. */
  leafText: string;

  green: string;
  greenInk: string;
  greenText: string;
  red: string;
  redInk: string;
  redText: string;
  blue: string;
  blueText: string;

  shadowSm: string;
  shadowMd: string;
  shadowLg: string;

  /** The scan-badge logo: a rounded tile (gradient) with QR finder corners, a P, and the PakLink wordmark. */
  logoBadgeFrom: string;
  logoBadgeTo: string;
  logoCorners: string;
  logoGlyph: string;
  logoWord: string;
  logoWordAccent: string;

  /** Public-site call to action: the flat brand teal used for pill buttons and its soft glow. */
  brandFill: string;
  brandFillHover: string;
  /** Text on a brand fill (4.5:1+). */
  brandInk: string;
  /** Colour of the accent line of a headline ("Never see the number."). */
  headlineAccent: string;
  /** Top-of-page sky tint that fades to the page colour behind the hero. */
  skyTint: string;
  /** Soft mint used for floating blobs and decorative washes. */
  mintTint: string;
}

export const lightPalette: Palette = {
  // A faint cool tint so white cards stand out on the dashboards; the public site paints white (see marketingLightOverrides).
  paper: "#F4F8F9",
  paperDim: "#E9F2F2",
  card: "#FFFFFF",
  line: "rgba(13, 27, 48, 0.10)",
  lineSoft: "rgba(13, 27, 48, 0.06)",

  text: "#0D1B30",
  textDim: "#3B4A5C",
  textFaint: "#566678",

  primary: "#0A8379",
  primaryHover: "#07706A",
  primaryActive: "#06625C",
  primarySoft: "#D8F1EF",
  primaryText: "#07726A",

  ink: "#0D1B30",
  inkSoft: "#16294A",
  inkLine: "#2A3D57",
  onInk: "#F4F8FB",
  onInkDim: "#B4C2D0",

  // Soft mint banner with navy text, as the brand mock-up's call-to-action band.
  bannerFrom: "#D3EFEE",
  bannerTo: "#E4F6F4",
  onBanner: "#0D1B30",
  onBannerDim: "#3B4A5C",

  amber: "#F2B12E",
  amberDeep: "#DC9A10",
  amberInk: "#2B1F00",
  amberText: "#8A5A00",
  amberDisplay: "#A86E00",
  amberOnInk: "#F2B12E",
  amberOnInkDisplay: "#F2B12E",

  leaf: "#9DBF2F",
  leafHover: "#8DB33A",
  leafInk: "#1E2A08",
  leafText: "#55730F",

  green: "#34A065",
  greenInk: "#0C3B21",
  greenText: "#1C6A3E",
  red: "#D94046",
  redInk: "#4B0F11",
  redText: "#C42A30",
  blue: "#2F7BD0",
  blueText: "#235FA3",

  shadowSm: "0 1px 2px rgba(13, 27, 48, 0.06)",
  shadowMd: "0 8px 22px rgba(13, 27, 48, 0.08), 0 1px 3px rgba(13, 27, 48, 0.05)",
  shadowLg: "0 22px 50px rgba(13, 27, 48, 0.14), 0 4px 10px rgba(13, 27, 48, 0.06)",

  logoBadgeFrom: "#0A8379",
  logoBadgeTo: "#2BB5A3",
  logoCorners: "#7FD8CB",
  logoGlyph: "#FFFFFF",
  logoWord: "#1C3047",
  logoWordAccent: "#0A8379",

  brandFill: "#0A8379",
  brandFillHover: "#07706A",
  brandInk: "#FFFFFF",
  headlineAccent: "#0A8379",
  skyTint: "#DEEAF9",
  mintTint: "#CFEFEC",
};

export const darkPalette: Palette = {
  paper: "#08121D",
  paperDim: "#0E1C2B",
  card: "#0F1D2C",
  line: "rgba(255, 255, 255, 0.09)",
  lineSoft: "rgba(255, 255, 255, 0.05)",

  text: "#EAF2F7",
  textDim: "#A9BAC9",
  textFaint: "#93A5B6",

  primary: "#0A8379",
  primaryHover: "#0E9A8E",
  primaryActive: "#087A71",
  primarySoft: "rgba(63, 208, 191, 0.14)",
  primaryText: "#3FD0BF",

  ink: "#EAF2F7",
  inkSoft: "#D4E1EC",
  inkLine: "rgba(8, 18, 29, 0.12)",
  onInk: "#08121D",
  onInkDim: "#3B4A5C",

  bannerFrom: "#0B3A3C",
  bannerTo: "#0E4F4C",
  onBanner: "#F2F8F8",
  onBannerDim: "#BFD6D6",

  amber: "#F2B12E",
  amberDeep: "#DC9A10",
  amberInk: "#2B1F00",
  amberText: "#F2B12E",
  amberDisplay: "#F2B12E",
  amberOnInk: "#8A5A00",
  amberOnInkDisplay: "#A86E00",

  leaf: "#9DBF2F",
  leafHover: "#B4D23F",
  leafInk: "#1E2A08",
  leafText: "#B8D64A",

  green: "#3DB872",
  greenInk: "#0C3B21",
  greenText: "#5CCB8A",
  red: "#E5555B",
  redInk: "#4B0F11",
  redText: "#F06A70",
  blue: "#5B9BEA",
  blueText: "#8AB8F2",

  shadowSm: "0 1px 2px rgba(0, 0, 0, 0.3)",
  shadowMd: "0 6px 18px rgba(0, 0, 0, 0.35)",
  shadowLg: "0 18px 44px rgba(0, 0, 0, 0.45)",

  logoBadgeFrom: "#2BB5A3",
  logoBadgeTo: "#0A8379",
  logoCorners: "#8FE3D8",
  logoGlyph: "#FFFFFF",
  logoWord: "#EAF2F7",
  logoWordAccent: "#3FD0BF",

  brandFill: "#0A8379",
  brandFillHover: "#0E9A8E",
  brandInk: "#FFFFFF",
  headlineAccent: "#3FD0BF",
  skyTint: "#10263B",
  mintTint: "#0E3B3B",
};

/**
 * The public website, sign-in/up and QR-scan pages (the `.marketing` scope, see css-variables.ts)
 * sit on plain white in light mode, as in the brand mock-up; every other colour is shared.
 */
export const marketingLightOverrides: Partial<Palette> = {
  paper: "#FFFFFF",
  paperDim: "#EEF7F6",
};

/** Corner radii shared by Tailwind (`rounded-sm/md/lg`) and Ant Design. */
export const radii = { sm: 8, md: 12, lg: 16 } as const;
