import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";
import { useAuthStore } from "@/store/use-auth-store";

/**
 * Global API client configured with the base URL.
 * Automatically prepends the base URL to all requests.
 */
export const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000/api",
  withCredentials: true, // Crucial for sending/receiving HttpOnly cookies (refresh tokens)
  headers: {
    "Content-Type": "application/json",
  },
});

/** True when the server answered that the session is over (401/403), as opposed to the request simply not getting through. */
const isSessionRefusal = (error: unknown): boolean => {
    const status = axios.isAxiosError(error) ? error.response?.status : undefined;
    return status === 401 || status === 403;
};

// Variables to handle token refresh concurrency
let isRefreshing = false;
let failedQueue: { resolve: (token: string) => void; reject: (error: unknown) => void }[] = [];

const processQueue = (error: unknown, token: string | null = null) => {
    failedQueue.forEach(prom => {
        if (error) {
            prom.reject(error);
        } else {
            prom.resolve(token as string);
        }
    });
    failedQueue = [];
};

// Request Interceptor: Attach access token
api.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
        const token = useAuthStore.getState().accessToken;
        if (token && config.headers) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

// Response Interceptor: Handle 401s and Token Refresh
api.interceptors.response.use(
    (response) => response,
    async (error: AxiosError) => {
        const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

        // If error is 401 and we haven't already retried
        if (error.response?.status === 401 && originalRequest && !originalRequest._retry) {
            
            // Skip refresh attempt if the failed request was the refresh endpoint itself,
            // or if it's the signin/signup endpoint (where 401 means invalid credentials, not an expired session).
            if (originalRequest.url?.includes('/auth/refresh') || 
                originalRequest.url?.includes('/auth/signin') || 
                originalRequest.url?.includes('/auth/signup')) {
                
                if (originalRequest.url?.includes('/auth/refresh')) {
                    useAuthStore.getState().clearAuth();
                }
                return Promise.reject(error);
            }

            if (isRefreshing) {
                // If a refresh is already in progress, queue this request
                return new Promise(function(resolve, reject) {
                    failedQueue.push({ resolve, reject });
                }).then(token => {
                    originalRequest.headers.Authorization = 'Bearer ' + token;
                    return api(originalRequest);
                }).catch(err => {
                    return Promise.reject(err);
                });
            }

            originalRequest._retry = true;
            isRefreshing = true;

            try {
                // Attempt to refresh the token. 
                // Assumes backend sends new accessToken in response, and sets new HttpOnly refresh cookie.
                const response = await axios.post(
                    `${api.defaults.baseURL}/auth/refresh`, 
                    {}, 
                    { withCredentials: true }
                );
                
                const { accessToken } = response.data;
                
                // Update global store
                useAuthStore.getState().setAccessToken(accessToken);
                
                // Update headers of original request
                originalRequest.headers.Authorization = `Bearer ${accessToken}`;
                
                // Process queued requests
                processQueue(null, accessToken);
                
                // Retry the original request
                return api(originalRequest);
                
            } catch (refreshError) {
                processQueue(refreshError, null);

                // Only the server refusing the refresh token ends the session. A dropped connection, a phone
                // waking from sleep or a server that is starting up must not sign the user out of the installed app.
                if (isSessionRefusal(refreshError)) {
                    useAuthStore.getState().clearAuth();
                    if (typeof window !== 'undefined') {
                        window.location.href = '/sign-in';
                    }
                }

                return Promise.reject(refreshError);
            } finally {
                isRefreshing = false;
            }
        }

        return Promise.reject(error);
    }
);

let refreshInFlight: Promise<string> | null = null;

/**
 * Gets a new access token from the refresh cookie and stores it. For code that cannot go through the axios
 * client (streamed responses use `fetch`), so it can recover from an expired token the same way. Callers
 * arriving together share one refresh.
 */
export function refreshAccessToken(): Promise<string> {
    refreshInFlight ??= axios
        .post<{ accessToken: string }>(`${api.defaults.baseURL}/auth/refresh`, {}, { withCredentials: true })
        .then(({ data }) => {
            useAuthStore.getState().setAccessToken(data.accessToken);
            return data.accessToken;
        })
        .finally(() => {
            refreshInFlight = null;
        });
    return refreshInFlight;
}
