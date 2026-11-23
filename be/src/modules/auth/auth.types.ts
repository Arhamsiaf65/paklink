export type SignUpInput = {
    displayName: string;
    userName: string;
    phoneNumber: string;
    password: string;
};

export type CreateSessionInput = {
    userId: string;
    refreshTokenHash: string;
    expiresAt: Date;
    userAgent?: string;
    ipAddress?: string;
};

export type UpdateSessionInput = Partial<CreateSessionInput> & {
    lastUsedAt?: Date;
    revokedAt?: Date;
    previousRefreshTokenHash?: string;
    rotatedAt?: Date;
};