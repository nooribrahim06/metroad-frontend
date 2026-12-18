import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect } from 'react';
import { getAuthSession, subscribeAuthSession } from '../../shared/auth/session';
import { AuthProvider } from '../../features/auth/AuthProvider';
import { PicoProvider } from '../../features/pico';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => {
        if (error?.code === 'ABORTED' || error?.code === 'INVALID_RESPONSE') return false;
        if (error?.status >= 400 && error?.status < 500) return false;
        return failureCount < 1;
      },
    },
  },
});

export function AppProviders({ children }) {
  useEffect(() => {
    const identity = session => session ? `${session.userId}:${session.permissions.join(',')}` : 'guest';
    let previous = identity(getAuthSession());
    return subscribeAuthSession(() => {
      const next = identity(getAuthSession());
      if (previous === next) return;
      previous = next;
      const filters = { predicate: query => ['map-personal', 'map-admin', 'my-profile', 'job-recommendations', 'cv-extraction-current', 'saved-jobs', 'saved-job-status'].includes(query.queryKey[0]) };
      queryClient.cancelQueries(filters);
      queryClient.removeQueries(filters);
    });
  }, []);
  return <QueryClientProvider client={queryClient}><AuthProvider><PicoProvider>{children}</PicoProvider></AuthProvider></QueryClientProvider>;
}
