import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface User {
    id: string;
    email: string;
    displayName: string;
    userName: string;
    phoneNumber?: string;
    systemRole?: "USER" | "ADMIN";
    [key: string]: unknown;
}

interface AuthState {
    accessToken: string | null;
    user: User | null;
    isAuthenticated: boolean;
    setAuth: (accessToken: string, user: User) => void;
    setAccessToken: (accessToken: string) => void;
    setUser: (user: User) => void;
    clearAuth: () => void;
}

export const useAuthStore = create<AuthState>()(
    persist(
        (set) => ({
            accessToken: null,
            user: null,
            isAuthenticated: false,
            
            setAuth: (accessToken, user) => set({ 
                accessToken, 
                user, 
                isAuthenticated: true 
            }),
            
            setAccessToken: (accessToken) => set({ 
                accessToken 
            }),
            
            setUser: (user) => set({ user }),
            
            clearAuth: () => set({ 
                accessToken: null, 
                user: null, 
                isAuthenticated: false 
            }),
        }),
        {
            name: 'auth-storage',
        }
    )
);
