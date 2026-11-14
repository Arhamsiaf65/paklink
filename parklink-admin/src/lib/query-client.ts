import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { AxiosError } from "axios";
import { getApiErrorMessage } from "@/lib/api-error";
import { notify } from "@/lib/notify";

/** Every failed load or unhandled action is reported the same way: one toast. */
const reportError = (error: unknown) => {
  // 401s are recovered by the Axios interceptor's silent refresh (or end in a redirect to login).
  if (error instanceof AxiosError && error.response?.status === 401) return;
  notify.error(getApiErrorMessage(error, error instanceof Error ? error.message : "An unexpected error occurred."));
};

export function createQueryClient() {
  return new QueryClient({
    queryCache: new QueryCache({ onError: reportError }),
    mutationCache: new MutationCache({
      // Mutations with their own onError already toast; reporting again would show the failure twice.
      onError: (error, _variables, _context, mutation) => {
        if (mutation.options.onError) return;
        reportError(error);
      },
    }),
    defaultOptions: {
      queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
    },
  });
}
