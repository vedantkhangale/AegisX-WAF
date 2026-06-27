import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface AuthStore {
    token: string | null;
    username: string | null;
    isAuthenticated: boolean;
    mfaPending: boolean;       // true after password OK, waiting for TOTP
    tempToken: string | null;  // short-lived token after password step
    setAuth: (token: string, username: string) => void;
    setMfaPending: (pending: boolean, tempToken?: string) => void;
    logout: () => void;
}

export const useAuthStore = create<AuthStore>()(
    persist(
        (set) => ({
            token: null,
            username: null,
            isAuthenticated: false,
            mfaPending: false,
            tempToken: null,

            setAuth: (token, username) =>
                set({ token, username, isAuthenticated: true, mfaPending: false, tempToken: null }),

            setMfaPending: (pending, tempToken) =>
                set({ mfaPending: pending, tempToken: tempToken ?? null }),

            logout: () =>
                set({ token: null, username: null, isAuthenticated: false, mfaPending: false, tempToken: null }),
        }),
        {
            name: 'aegisx-auth',
            // Only persist token and username - not transient MFA state
            partialize: (state) => ({ token: state.token, username: state.username, isAuthenticated: state.isAuthenticated }),
        }
    )
);

// Attach JWT to every fetch automatically
export function authFetch(url: string, options: RequestInit = {}): Promise<Response> {
    const token = useAuthStore.getState().token;
    return fetch(url, {
        ...options,
        headers: {
            ...(options.headers ?? {}),
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            'Content-Type': 'application/json',
        },
    });
}
