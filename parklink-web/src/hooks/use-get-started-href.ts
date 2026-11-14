import { useAuthStore } from "@/store/use-auth-store";

/** Where the "Get Started" buttons lead: the dashboard for signed-in visitors, sign-up for everyone else. */
export function useGetStartedHref() {
  const isAuthenticated = useAuthStore((state) => !!state.accessToken);
  return isAuthenticated ? "/dashboard" : "/sign-up";
}
