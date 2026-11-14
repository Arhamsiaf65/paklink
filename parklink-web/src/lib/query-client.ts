import { QueryClient, QueryCache, MutationCache } from "@tanstack/react-query";
import { notify } from "@/lib/notify";
import { AxiosError } from "axios";
import { getApiErrorMessage } from "@/lib/api-error";

const handleGlobalError = (error: unknown) => {
  // Ignore 401s if they are being handled by the Axios interceptor's silent refresh
  if (error instanceof AxiosError && error.response?.status === 401) {
    return;
  }

  const fallback = error instanceof Error ? error.message : "An unexpected error occurred.";
  notify.error(getApiErrorMessage(error, fallback));
};

/**
 * Set `meta: REPORTS_OWN_ERROR` on a query whose page shows its own error state, so the
 * failure is not also announced as a toast.
 */
export const REPORTS_OWN_ERROR = { reportsOwnError: true } as const;

export function createQueryClient() {
  return new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => {
        if (query.meta?.reportsOwnError) return;
        handleGlobalError(error);
      },
    }),
    mutationCache: new MutationCache({
      // The cache handler runs in addition to a mutation's own onError; skip mutations
      // that already report their errors, or the user sees the same failure twice.
      onError: (error, _variables, _context, mutation) => {
        if (mutation.options.onError) return;
        handleGlobalError(error);
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000,
        retry: 1,
        refetchOnWindowFocus: false,
      },
    },
  });
}
