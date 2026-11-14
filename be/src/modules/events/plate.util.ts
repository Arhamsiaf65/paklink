/** Letters and digits of a plate, upper-case, no separators: "LEA-4729" and "lea 4729" are both "LEA4729". */
export const plateKeyOf = (plate: string): string => plate.toUpperCase().replace(/[^A-Z0-9]/g, '');

/** "+923001234567" -> "03xx xxx 4567": enough for staff to confirm it is the right person, not enough to copy. */
export const maskPhone = (phoneNumber: string): string => {
    const national = phoneNumber.replace(/^\+92/, '0');
    return `${national.slice(0, 2)}xx xxx ${national.slice(-4)}`;
};
