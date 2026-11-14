import { api } from "@/lib/api";
import type { User } from "@/lib/store/useAuthStore";

export interface AdminCredentials {
  email: string;
  password: string;
}

export interface AdminSession {
  user: User;
  token: string;
}

export async function adminLogin(credentials: AdminCredentials): Promise<AdminSession> {
  const response = await api.post("/admin-auth/login", credentials);
  return response.data.data;
}
