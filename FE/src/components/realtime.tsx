'use client';
import { useEffect } from 'react';
import { useSession } from './session';
import { useToast } from './toast';

export function Realtime() {
  const { user } = useSession();
  const toast = useToast();

  useEffect(() => {
    if (!user) return;
    let socket: WebSocket | null = null;
    let retry = 0;
    let closed = false;
    let timer: number | undefined;
    let lastChainId = 0;

    const url = (() => {
      if (process.env.NEXT_PUBLIC_WS_URL) return process.env.NEXT_PUBLIC_WS_URL;
      const local = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
      const scheme = location.protocol === 'https:' ? 'wss' : 'ws';
      return local
        ? 'ws://127.0.0.1:8080/ws'
        : `${scheme}://${location.host}/ws`;
    })();

    const connect = () => {
      if (closed) return;
      try {
        socket = new WebSocket(lastChainId ? `${url}?after=${lastChainId}` : url);
      } catch {
        return;
      }
      socket.onopen = () => {
        retry = 0;
      };
      socket.onmessage = (message) => {
        try {
          const event = JSON.parse(String(message.data));
          window.dispatchEvent(new CustomEvent('edubchain:realtime', { detail: event }));
          if (event.type === 'notification' && event.notification?.title) {
            window.dispatchEvent(new Event('edu:notifications-changed'));
            toast(event.notification.title);
          }
          if (event.type === 'chain_event') {
            const id = Number(event.event?.id || 0);
            if (id > lastChainId) lastChainId = id;
            window.dispatchEvent(new Event('edubchain:chain-event'));
          }
        } catch {
          // Ignore messages that are not JSON; the server only sends JSON.
        }
      };
      socket.onclose = () => {
        if (closed) return;
        retry += 1;
        timer = window.setTimeout(connect, Math.min(30000, 1000 * 2 ** Math.min(retry, 5)));
      };
      socket.onerror = () => socket?.close();
    };

    connect();
    return () => {
      closed = true;
      window.clearTimeout(timer);
      socket?.close();
    };
  }, [user, toast]);

  return null;
}
