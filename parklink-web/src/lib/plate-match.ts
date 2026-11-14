/** Whether a plate read by the camera is the registration number a sticker belongs to. */
export type PlateComparison = "match" | "different";

const digitsOf = (plate: string) => plate.replace(/\D/g, "");
const lettersOf = (plate: string) => plate.toUpperCase().replace(/[^A-Z]/g, "");

/** Registrations like "LEB-17-1234" carry a two-digit year before the number the camera reads. */
const REGISTRATION_YEAR_LENGTH = 2;
const YEAR_PLATE_DIGITS = 6;

/**
 * Compares what the camera read (letters and digits, either may be missing when it was not legible)
 * with the sticker's registration number. The digits must agree; when the letters were read too, they
 * must agree as well (LEA-4729 is not LEB-4729). Never guesses: anything else is "different".
 */
export function comparePlate(read: { letters: string; digits: string }, registration: string): PlateComparison {
  const registeredDigits = digitsOf(registration);
  const registeredLetters = lettersOf(registration);

  const sameNumber =
    registeredDigits === read.digits ||
    (registeredDigits.length === YEAR_PLATE_DIGITS && registeredDigits.slice(REGISTRATION_YEAR_LENGTH) === read.digits);
  if (!sameNumber) return "different";
  if (read.letters && registeredLetters && read.letters !== registeredLetters) return "different";
  return "match";
}
