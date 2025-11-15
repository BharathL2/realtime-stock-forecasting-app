import { render, screen, act } from "@testing-library/react";
import React from "react";
import useWebSocket from "../src/hooks/useWebSocket";

class MockWebSocket {
  static instances = [];

  constructor(url) {
    this.url = url;
    this.readyState = MockWebSocket.CONNECTING;
    this.listeners = {};
    MockWebSocket.instances.push(this);
    setTimeout(() => {
      this.readyState = MockWebSocket.OPEN;
      this.dispatchEvent({ type: "open" });
    }, 0);
  }

  addEventListener(type, handler) {
    this.listeners[type] = this.listeners[type] || [];
    this.listeners[type].push(handler);
  }

  removeEventListener(type, handler) {
    if (!this.listeners[type]) return;
    this.listeners[type] = this.listeners[type].filter((fn) => fn !== handler);
  }

  send(payload) {
    this.lastSent = payload;
  }

  close() {
    this.readyState = MockWebSocket.CLOSED;
    this.dispatchEvent({ type: "close" });
  }

  dispatchEvent(event) {
    const handlers = this.listeners[event.type] || [];
    handlers.forEach((handler) => handler(event));
  }
}

MockWebSocket.CONNECTING = 0;
MockWebSocket.OPEN = 1;
MockWebSocket.CLOSING = 2;
MockWebSocket.CLOSED = 3;

describe("useWebSocket", () => {
  let originalWebSocket;

  beforeEach(() => {
    originalWebSocket = global.WebSocket;
    global.WebSocket = MockWebSocket;
    MockWebSocket.instances = [];
  });

  afterEach(() => {
    global.WebSocket = originalWebSocket;
  });

  function Harness() {
    const { connected } = useWebSocket("ws://test", () => {});
    return <div>{connected ? "connected" : "disconnected"}</div>;
  }

  test("sets connected true once socket opens", async () => {
    render(<Harness />);

    expect(screen.getByText("disconnected")).toBeInTheDocument();

    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByText("connected")).toBeInTheDocument();
  });
});
