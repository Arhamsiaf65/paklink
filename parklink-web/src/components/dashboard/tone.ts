/** Accent colours for dashboard metrics; the classes are defined in app/globals.css. */
export type Tone = "primary" | "blue" | "green" | "amber" | "red";

export const toneClass = (tone: Tone) => `tone-${tone}`;
