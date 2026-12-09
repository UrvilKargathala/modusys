import { useCallback, useRef, useState } from 'react';

export function usePullRefresh(refresh: () => Promise<unknown> | unknown) {
  const latest = useRef(refresh);
  latest.current = refresh;
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await latest.current();
    } finally {
      setRefreshing(false);
    }
  }, []);
  return { refreshing, onRefresh };
}
