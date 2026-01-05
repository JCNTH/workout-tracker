import { QueryClient } from "@tanstack/react-query";

// Create a singleton QueryClient with caching configuration matching Auctor
export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        refetchOnWindowFocus: false,
        refetchOnMount: true,
        staleTime: 5 * 60 * 1000, // 5 minutes - data considered fresh
        gcTime: 10 * 60 * 1000, // 10 minutes - garbage collection time
        retry: 1, // Only retry once on failure
      },
      mutations: {
        retry: 0, // Don't retry mutations
      },
    },
  });
}

// Browser-side singleton
let browserQueryClient: QueryClient | undefined = undefined;

export function getQueryClient() {
  if (typeof window === "undefined") {
    // Server: always create a new query client
    return makeQueryClient();
  }

  // Browser: use singleton
  if (!browserQueryClient) {
    browserQueryClient = makeQueryClient();
  }
  return browserQueryClient;
}

