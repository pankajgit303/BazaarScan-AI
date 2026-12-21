'use client';

/**
 * Real-Time Server-Sent Events (SSE) hook for `/api/events/:phone`.
 * Delivers instant scan completions, simulator messages, and broadcast status updates.
 */
import { useEffect, useRef, useState } from 'react';
import type { Broadcast, ChatMessage, Scan } from './types';

interface UseEventsHandlers {
  onScanUpdated?: (scan: Scan) => void;
  onMessageCreated?: (message: ChatMessage) => void;
  onBroadcastUpdated?: (broadcast: Broadcast) => void;
}

export function useRealtimeEvents(phone: string | null, handlers: UseEventsHandlers) {
  const [connected, setConnected] = useState(false);
  const ref = useRef(handlers);
  ref.current = handlers;

  useEffect(() => {
    if (!phone || typeof EventSource === 'undefined') {
      setConnected(false);
      return;
    }

    const es = new EventSource(`/api/events/${encodeURIComponent(phone)}`);

    es.addEventListener('connected', () => setConnected(true));
    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);

    es.addEventListener('scan.updated', (ev) => {
      try {
        ref.current.onScanUpdated?.(JSON.parse((ev as MessageEvent).data) as Scan);
      } catch {
        // ignore malformed event
      }
    });

    es.addEventListener('message.created', (ev) => {
      try {
        ref.current.onMessageCreated?.(JSON.parse((ev as MessageEvent).data) as ChatMessage);
      } catch {
        // ignore malformed event
      }
    });

    es.addEventListener('broadcast.updated', (ev) => {
      try {
        ref.current.onBroadcastUpdated?.(JSON.parse((ev as MessageEvent).data) as Broadcast);
      } catch {
        // ignore malformed event
      }
    });

    return () => {
      es.close();
      setConnected(false);
    };
  }, [phone]);

  return { connected };
}
