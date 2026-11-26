import { AppState, AppStateStatus } from 'react-native';
import { supabase } from '@/lib/supabase/client';

type NetworkStatusListener = (isOnline: boolean) => void;
type ReconnectCallback = () => void;

class NetworkRecoveryManager {
  private isOnline: boolean = true;
  private listeners: Set<NetworkStatusListener> = new Set();
  private reconnectCallbacks: Set<ReconnectCallback> = new Set();
  private pingInterval: ReturnType<typeof setInterval> | null = null;
  private appStateSubscription: ReturnType<typeof AppState.addEventListener> | null = null;
  private wasOffline: boolean = false;

  constructor() {
    this.startMonitoring();
  }

  public getOnlineStatus(): boolean {
    return this.isOnline;
  }

  public subscribeStatus(listener: NetworkStatusListener): () => void {
    this.listeners.add(listener);
    listener(this.isOnline);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Register a callback to be called whenever network connectivity is recovered.
   * Screens register their load/refresh functions here to guarantee data fresh-up.
   */
  public onReconnect(callback: ReconnectCallback): () => void {
    this.reconnectCallbacks.add(callback);
    return () => {
      this.reconnectCallbacks.delete(callback);
    };
  }

  private notifyStatus(online: boolean) {
    if (this.isOnline === online) return;

    this.isOnline = online;
    this.listeners.forEach((listener) => {
      try {
        listener(online);
      } catch (err) {
        console.warn('[NetworkRecovery] listener error:', err);
      }
    });

    if (online && this.wasOffline) {
      console.log('[NetworkRecovery] Network restored. Recovering realtime & refreshing data...');
      this.wasOffline = false;
      this.handleReconnection();
    } else if (!online) {
      this.wasOffline = true;
      console.warn('[NetworkRecovery] Network disconnected. Pausing active transactions.');
    }
  }

  public async checkConnectivity(): Promise<boolean> {
    try {
      const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
      if (!url) return true;

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);

      // Lightweight ping to Supabase base URL or health endpoint
      const res = await fetch(`${url}/auth/v1/health`, {
        method: 'GET',
        headers: { 'Cache-Control': 'no-cache' },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      const isReachable = res.status < 500;
      this.notifyStatus(isReachable);
      return isReachable;
    } catch {
      this.notifyStatus(false);
      return false;
    }
  }

  private handleReconnection() {
    // 1. Reconnect Supabase Realtime WebSocket if disconnected
    try {
      supabase.realtime.connect();
      // Ensure all registered channels are active
      const channels = supabase.getChannels();
      channels.forEach((ch) => {
        if (ch.state === 'closed' || ch.state === 'errored') {
          ch.subscribe();
        }
      });
    } catch (err) {
      console.warn('[NetworkRecovery] Realtime reconnect error:', err);
    }

    // 2. Trigger screen re-fetch callbacks to pull latest authoritative state
    this.reconnectCallbacks.forEach((cb) => {
      try {
        cb();
      } catch (err) {
        console.warn('[NetworkRecovery] Reconnect callback error:', err);
      }
    });
  }

  private startMonitoring() {
    // Initial check
    this.checkConnectivity();

    // Check periodically (every 10s)
    this.pingInterval = setInterval(() => {
      this.checkConnectivity();
    }, 10000);

    // Re-check when app comes to foreground from background/lockscreen
    this.appStateSubscription = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        this.checkConnectivity();
      }
    });
  }

  public destroy() {
    if (this.pingInterval) clearInterval(this.pingInterval);
    if (this.appStateSubscription) this.appStateSubscription.remove();
    this.listeners.clear();
    this.reconnectCallbacks.clear();
  }
}

export const networkRecovery = new NetworkRecoveryManager();
