import bcrypt from "bcrypt";

const SALT_ROUNDS = 10;


export const hashPassword = async (password: string): Promise<string> => {
    return bcrypt.hash(password, SALT_ROUNDS);
};

/**
 * Compares a plain text password with a hashed password.
 * @param password The plain text password to verify.
 * @param hash The hashed password to compare against.
 * @returns A promise that resolves to true if passwords match, false otherwise.
 */
export const comparePassword = async (password: string, hash: string): Promise<boolean> => {
    return bcrypt.compare(password, hash);
};
