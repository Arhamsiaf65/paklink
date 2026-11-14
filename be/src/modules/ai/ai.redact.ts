/**
 * Strips personal identifiers from text before it is sent to a hosted model. Free-tier model
 * providers may keep and review what they receive, so nothing that identifies a person goes out.
 *
 * Limits, stated plainly: this catches phone numbers, e-mail addresses, national ID numbers and
 * chat/session tokens by pattern. It cannot recognise a name written in free text, so features
 * must still avoid sending data that is mostly personal.
 */
export interface Redacted {
    text: string;
    /** How many things were removed; useful for logging that redaction happened. */
    redactions: number;
}

const RULES: { pattern: RegExp; replacement: string }[] = [
    // Longest and most specific first, so a CNIC is not half-eaten by the phone rule.
    { pattern: /\b\d{5}-?\d{7}-?\d\b/g, replacement: "[id-number]" },
    { pattern: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, replacement: "[email]" },
    // Chat links carry a secret token in the path; so does anything that is a long hex string.
    { pattern: /\b[0-9a-f]{32,}\b/gi, replacement: "[token]" },
    // +92 300 1234567, 0300-1234567, 03001234567, 300 1234567
    { pattern: /(?<!\d)(?:(?:\+?92|0)[\s-]?)?3\d{2}[\s-]?\d{7}(?!\d)/g, replacement: "[phone]" },
    // Any other long digit run that looks like a phone number (landlines, other countries).
    { pattern: /\+?\d[\d\s-]{8,}\d/g, replacement: "[phone]" },
];

export const redactPersonalData = (input: string): Redacted => {
    let text = input;
    let redactions = 0;
    for (const { pattern, replacement } of RULES) {
        text = text.replace(pattern, () => {
            redactions += 1;
            return replacement;
        });
    }
    return { text, redactions };
};
