import userRepository from "./user.repository.js";
import { AppError } from "../../utils/AppError.js";
import { hashPassword, comparePassword } from "../../utils/password.util.js";

const getProfile = async (userId: string) => {
    const user = await userRepository.findById(userId);
    if (!user) throw new AppError("User not found", 404);
    return user;
};

const updateProfile = async (userId: string, displayName: string) => {
    if (!displayName || displayName.trim() === "") {
        throw new AppError("Display name is required", 400);
    }
    return userRepository.updateProfile(userId, displayName.trim());
};

const updateQuietHours = async (userId: string, quietHours: { start: number; end: number } | null) => {
    return userRepository.updateQuietHours(userId, quietHours?.start ?? null, quietHours?.end ?? null);
};

const changePassword = async (userId: string, currentPassword: string, newPassword: string) => {
    if (!currentPassword || !newPassword) {
        throw new AppError("Current and new password are required", 400);
    }

    if (newPassword.length < 8) {
        throw new AppError("New password must be at least 8 characters", 400);
    }

    const currentHash = await userRepository.getPasswordHash(userId);
    if (!currentHash) throw new AppError("User not found", 404);

    const isValid = await comparePassword(currentPassword, currentHash);
    if (!isValid) throw new AppError("Incorrect current password", 401);

    const newHash = await hashPassword(newPassword);
    await userRepository.updatePassword(userId, newHash);
    return { success: true };
};

const getActivity = async (userId: string) => {
    return userRepository.getActivity(userId);
};

export default {
    getProfile,
    updateProfile,
    updateQuietHours,
    changePassword,
    getActivity,
};
