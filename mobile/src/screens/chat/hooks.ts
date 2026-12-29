import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getTeamUnread, listCustomerWork, listTeamCustomers, loadTeamFeed, markTeamRead, type TeamFeed } from '../../api/team-chat';

const FEED = ['team-chat', 'feed'];
const UNREAD = ['team-chat-unread'];

export function useTeamFeed(active: boolean) {
  const client = useQueryClient();
  const loading = useRef(false);
  const [olderError, setOlderError] = useState<string | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const query = useQuery({
    queryKey: FEED,
    queryFn: async () => {
      const shown = client.getQueryData<TeamFeed>(FEED);
      if (!shown?.from) return loadTeamFeed({});
      const { items } = await loadTeamFeed({ from: shown.from });
      return { ...shown, items };
    },
    staleTime: 0,
    refetchInterval: active ? 4000 : false,
  });

  const loadOlder = async () => {
    const shown = client.getQueryData<TeamFeed>(FEED);
    if (!shown?.from || !shown.hasMore || loading.current) return;
    loading.current = true;
    setLoadingOlder(true);
    setOlderError(null);
    try {
      const older = await loadTeamFeed({ before: shown.from });
      await client.cancelQueries({ queryKey: FEED });
      client.setQueryData<TeamFeed>(FEED, (now) => ({
        items: [...older.items, ...(now?.items ?? [])],
        from: older.from ?? shown.from,
        hasMore: older.hasMore,
      }));
    } catch (e) {
      setOlderError(e instanceof Error ? e.message : "Couldn't load older messages.");
    } finally {
      loading.current = false;
      setLoadingOlder(false);
    }
  };

  return { ...query, loadOlder, loadingOlder, olderError };
}

export function usePendingWork(active: boolean) {
  return useQuery({
    queryKey: ['team-chat', 'pending'],
    queryFn: () => loadTeamFeed({ view: 'pending' }).then((f) => f.items),
    refetchInterval: active ? 10_000 : false,
  });
}

export function useTeamCustomers(active: boolean) {
  return useQuery({ queryKey: ['team-chat', 'customers'], queryFn: listTeamCustomers, staleTime: 0, refetchInterval: active ? 10_000 : false });
}

export function useCustomerWork(customerId: string, active: boolean) {
  return useQuery({
    queryKey: ['customer-work', customerId],
    queryFn: () => listCustomerWork(customerId),
    enabled: active,
    refetchInterval: active ? 15_000 : false,
  });
}

export function useTeamUnread(active: boolean): number {
  return useQuery({ queryKey: UNREAD, queryFn: getTeamUnread, retry: false, refetchInterval: active ? 20_000 : false }).data ?? 0;
}

export function useMarkTeamRead() {
  const client = useQueryClient();
  return async () => {
    try {
      await markTeamRead();
      client.setQueryData(UNREAD, 0);
    } catch {
    }
  };
}
