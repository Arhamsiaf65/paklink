import { api } from "@/lib/api";

export interface UserProfile {
  displayName: string;
  userName: string;
  phoneNumber: string;
  createdAt: string;
  /** Quiet hours as minutes of the day (0-1439) in Pakistan time; both null when off. */
  quietHoursStart: number | null;
  quietHoursEnd: number | null;
}

/** A daily window, as minutes of the day. It may wrap past midnight (22:00 to 07:00). */
export interface QuietHours {
  start: number;
  end: number;
}

export interface PasswordChange {
  currentPassword: string;
  newPassword: string;
}

export const fetchProfile = async (): Promise<UserProfile> => (await api.get("/users/profile")).data.user;

export const updateProfile = async (changes: Pick<UserProfile, "displayName">): Promise<UserProfile> =>
  (await api.patch("/users/profile", changes)).data.user;

/** Pass null to turn quiet hours off. */
export const updateQuietHours = async (quietHours: QuietHours | null): Promise<UserProfile> =>
  (await api.put("/users/quiet-hours", { quietHours })).data.user;

export const changePassword = async (change: PasswordChange): Promise<void> => {
  await api.post("/users/change-password", change);
};

/** A device where the user is signed in (one refresh-token session). */
export interface SignedInDevice {
  id: string;
  /** When the device signed in. */
  createdAt: string;
  /** Null until the session is first refreshed. */
  lastUsedAt: string | null;
  userAgent: string | null;
  ipAddress: string | null;
}

export const fetchSignedInDevices = async (): Promise<SignedInDevice[]> => (await api.get("/auth/sessions")).data.sessions ?? [];

export const signOutDevice = async (sessionId: string): Promise<void> => {
  await api.delete(`/auth/sessions/${sessionId}`);
};
