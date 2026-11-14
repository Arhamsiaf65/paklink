"""
Finds number-plate candidates among the text PaddleOCR detects in a photo or video frame.

A street frame contains plenty of text that is not a plate (shop signs, phone numbers, a
"PUNJAB" band above the registration), so instead of joining every digit in the image, text
regions are grouped into lines and only lines shaped like a Pakistani registration are kept:
1-3 letters, an optional 2-digit year, then 1-4 digits (e.g. "LEA 4729", "LEB-17-1234",
"ICT 4417"). Pure functions only, so this file is unit-tested without loading the OCR model.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field

# Letters then digits, separators already removed. Up to 4 digits are the number; exactly 6 are
# a 2-digit registration year plus the number ("LEB-17-1234"). Splitting fewer digits would be a
# guess, since "LEA4729" must stay number 4729, not year 47 + number 29.
PLATE_PATTERN = re.compile(r"^([A-Z]{1,3})(\d{1,4}|\d{6})$")
DIGITS_ONLY = re.compile(r"^\d{3,4}$")

MIN_TOKEN_CONFIDENCE = 0.5
# Tokens belong to one line when their vertical centres are this close (as a share of height)...
SAME_LINE_TOLERANCE = 0.6
# ...and the horizontal gap between them is at most this many token heights.
MAX_WORD_GAP = 1.6


@dataclass
class Token:
    text: str
    confidence: float
    x1: float
    y1: float
    x2: float
    y2: float

    @property
    def height(self) -> float:
        return max(self.y2 - self.y1, 1.0)

    @property
    def center_y(self) -> float:
        return (self.y1 + self.y2) / 2


@dataclass
class PlateCandidate:
    text: str
    letters: str
    digits: str
    confidence: float
    box: list[int] = field(default_factory=list)

    def to_dict(self) -> dict:
        return {
            "text": self.text,
            "letters": self.letters,
            "digits": self.digits,
            "confidence": round(self.confidence, 4),
            "box": self.box,
        }


def tokens_from_paddle(result) -> list[Token]:
    """PaddleOCR 2.7 returns [[ [box points], (text, confidence) ], ...] per image."""
    tokens: list[Token] = []
    for line in result or []:
        for box, (text, confidence) in line or []:
            xs = [point[0] for point in box]
            ys = [point[1] for point in box]
            tokens.append(Token(text, float(confidence), min(xs), min(ys), max(xs), max(ys)))
    return tokens


def group_lines(tokens: list[Token]) -> list[list[Token]]:
    """Joins tokens that sit side by side on one line, left to right."""
    lines: list[list[Token]] = []
    for token in sorted(tokens, key=lambda t: t.x1):
        for line in lines:
            last = line[-1]
            same_row = abs(token.center_y - last.center_y) <= SAME_LINE_TOLERANCE * max(token.height, last.height)
            close = 0 <= token.x1 - last.x2 <= MAX_WORD_GAP * max(token.height, last.height)
            if same_row and close:
                line.append(token)
                break
        else:
            lines.append([token])
    return lines


def _normalise(text: str) -> str:
    return re.sub(r"[^A-Z0-9]", "", text.upper())


def plate_from_line(line: list[Token]) -> PlateCandidate | None:
    if any(token.confidence < MIN_TOKEN_CONFIDENCE for token in line):
        return None
    joined = _normalise("".join(token.text for token in line))
    confidence = sum(token.confidence for token in line) / len(line)
    box = [
        round(min(t.x1 for t in line)),
        round(min(t.y1 for t in line)),
        round(max(t.x2 for t in line)),
        round(max(t.y2 for t in line)),
    ]

    match = PLATE_PATTERN.match(joined)
    if match:
        letters, all_digits = match.groups()
        year, number = (all_digits[:2], all_digits[2:]) if len(all_digits) == 6 else ("", all_digits)
        text = f"{letters} {year + '-' if year else ''}{number}"
        return PlateCandidate(text, letters, number, confidence, box)
    if DIGITS_ONLY.match(joined):
        # The letters were not readable; the number alone is still useful, at lower weight.
        return PlateCandidate(joined, "", joined, confidence * 0.8, box)
    return None


def find_plates(tokens: list[Token]) -> list[PlateCandidate]:
    """Plate-shaped lines, most confident first, one per distinct reading."""
    candidates = [plate for line in group_lines(tokens) if (plate := plate_from_line(line))]
    best: dict[str, PlateCandidate] = {}
    for candidate in candidates:
        key = candidate.letters + candidate.digits
        if key not in best or candidate.confidence > best[key].confidence:
            best[key] = candidate
    return sorted(best.values(), key=lambda plate: plate.confidence, reverse=True)
