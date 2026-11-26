import { useEffect, useState } from 'react';
import { networkRecovery } from './networkRecovery';

/**
 * Hook that listens to network connectivity and invokes an optional refetch callback
 * whenever the connection is restored after a network outage.
 */
export function useNetworkRecovery(onReconnect?: () => void) {
  const [isOnline, setIsOnline] = useState<boolean>(networkRecovery.getOnlineStatus());

  useEffect(() => {
    const unsubStatus = networkRecovery.subscribeStatus((status) => {
      setIsOnline(status);
    });

    let unsubReconnect: (() => void) | undefined;
    if (onReconnect) {
      unsubReconnect = networkRecovery.onReconnect(onReconnect);
    }

    return () => {
      unsubStatus();
      if (unsubReconnect) unsubReconnect();
    };
  }, [onReconnect]);

  return { isOnline, checkNow: () => networkRecovery.checkConnectivity() };
}
