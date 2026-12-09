import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { startPush } from '../lib/push';
import { navigationRef } from './ref';

function openBell(tries = 0) {
  if (navigationRef.isReady()) navigationRef.navigate('Notifications');
  else if (tries < 20) setTimeout(() => openBell(tries + 1), 150);
}

export function PushSetup() {
  const queryClient = useQueryClient();
  useEffect(
    () =>
      startPush(
        () => {
          queryClient.invalidateQueries({ queryKey: ['notifications'] });
          openBell();
        },
        () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
      ),
    [queryClient],
  );
  return null;
}
