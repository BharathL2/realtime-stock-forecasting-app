import { useCallback, useEffect, useRef, useState } from "react";

const DEFAULT_OPTIONS = {
  retryLimit: 5,
  retryDelay: 500,
  maxRetryDelay: 8000,
};

export default function useWebSocket(wsUrl, onMessage, options = {}) {
  const { retryLimit, retryDelay, maxRetryDelay } = {
    ...DEFAULT_OPTIONS,
    ...options,
  };

  const socketRef = useRef(null);
  const manualCloseRef = useRef(false);
  const attemptsRef = useRef(0);
  const reconnectTimerRef = useRef(null);
  const connectRef = useRef(() => {});

  const [connected, setConnected] = useState(false);

  const clearReconnectTimer = useCallback(() => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  }, []);

  const close = useCallback(() => {
    manualCloseRef.current = true;
    clearReconnectTimer();
    if (socketRef.current) {
      try {
        socketRef.current.close();
      } catch (error) {
        console.warn("useWebSocket close error", error);
      }
      socketRef.current = null;
    }
  }, [clearReconnectTimer]);

  const scheduleReconnect = useCallback(() => {
    if (manualCloseRef.current) return;
    if (attemptsRef.current >= retryLimit) return;

    const delay = Math.min(
      retryDelay * Math.pow(2, attemptsRef.current),
      maxRetryDelay
    );
    attemptsRef.current += 1;
    clearReconnectTimer();
    reconnectTimerRef.current = setTimeout(() => {
      connectRef.current();
    }, delay);
  }, [clearReconnectTimer, maxRetryDelay, retryDelay, retryLimit]);

  const connect = useCallback(() => {
    if (!wsUrl) return;
    try {
      const socket = new WebSocket(wsUrl);
      socketRef.current = socket;
      manualCloseRef.current = false;

      socket.addEventListener("open", () => {
        attemptsRef.current = 0;
        setConnected(true);
      });

      socket.addEventListener("message", (event) => {
        if (!onMessage) return;
        try {
          const data = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
          onMessage(data);
        } catch (error) {
          console.warn("useWebSocket message parse error", error);
          onMessage(event.data);
        }
      });

      socket.addEventListener("close", () => {
        setConnected(false);
        if (!manualCloseRef.current) {
          scheduleReconnect();
        }
      });

      socket.addEventListener("error", (error) => {
        console.warn("useWebSocket socket error", error);
        socket.close();
      });
    } catch (error) {
      console.warn("useWebSocket connection error", error);
      scheduleReconnect();
    }
  }, [onMessage, scheduleReconnect, wsUrl]);

  useEffect(() => {
    connectRef.current = connect;
  }, [connect]);

  const send = useCallback(
    (payload) => {
      const socket = socketRef.current;
      if (!socket || socket.readyState !== WebSocket.OPEN) {
        console.warn("useWebSocket send skipped: socket not open");
        return false;
      }
      socket.send(payload);
      return true;
    },
    []
  );

  useEffect(() => {
    if (wsUrl) {
      connectRef.current();
    }

    return () => {
      close();
    };
  }, [close, wsUrl]);

  useEffect(() => {
    return () => {
      clearReconnectTimer();
    };
  }, [clearReconnectTimer]);

  return { connected, send, close };
}
