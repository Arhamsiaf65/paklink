import { randomInt } from "node:crypto";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O or 1/I, which are easily misread on print
const GROUP_LENGTH = 4;

const randomGroup = () =>
    Array.from({ length: GROUP_LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

/** Public QR identifier printed on a sticker, e.g. "PLK-7KQ2-M9XD". Cryptographically random so codes cannot be enumerated. */
export const generateStickerCode = () => `PLK-${randomGroup()}-${randomGroup()}`;
