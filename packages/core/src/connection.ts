/**
 * GatewayConnection — a thin, typed facade over `JsonRpcGatewayClient`.
 *
 * Adds: URL+token assembly, explicit connect/reconnect, typed request helpers,
 * and an event subscription surface. Transport stays the vendored client, so
 * the socket factory can be swapped for React Native's WebSocket if needed.
 */

import {
  JsonRpcGatewayClient,
  type ConnectionState,
  type GatewayEvent,
  type GatewayEventName,
} from "@hermes-app/protocol";
import type { GatewayConfig } from "./types.ts";

export class GatewayConnection {
  readonly client: JsonRpcGatewayClient;
  private config: GatewayConfig | null = null;
  private unsubscribers: Array<() => void> = [];

  constructor(options?: { requestIdPrefix?: string; socketFactory?: (url: string) => WebSocket }) {
    this.client = new JsonRpcGatewayClient({
      requestIdPrefix: options?.requestIdPrefix ?? "app",
      ...(options?.socketFactory ? { socketFactory: options.socketFactory } : {}),
    });
  }

  get state(): ConnectionState {
    return this.client.connectionState;
  }

  get connected(): boolean {
    return this.state === "open";
  }

  /** The active gateway config (wsUrl + token), or null before connect. */
  get activeConfig(): GatewayConfig | null {
    return this.config;
  }

  async connect(config: GatewayConfig): Promise<void> {
    this.config = config;
    const sep = config.wsUrl.includes("?") ? "&" : "?";
    const url = `${config.wsUrl}${sep}token=${encodeURIComponent(config.token)}`;
    await this.client.connect(url);
  }

  close(): void {
    this.client.close();
    for (const un of this.unsubscribers) un();
    this.unsubscribers = [];
  }

  /** Typed JSON-RPC request to the gateway. */
  request<T>(method: string, params: Record<string, unknown> = {}): Promise<T> {
    return this.client.request<T>(method, params);
  }

  onState(handler: (state: ConnectionState) => void): () => void {
    const un = this.client.onState(handler);
    this.unsubscribers.push(un);
    return un;
  }

  on<K extends GatewayEventName>(type: K, handler: (event: GatewayEvent<K>) => void): () => void {
    const un = this.client.on(type, handler);
    this.unsubscribers.push(un);
    return un;
  }

  onAny(handler: (event: GatewayEvent) => void): () => void {
    const un = this.client.onAny(handler);
    this.unsubscribers.push(un);
    return un;
  }
}
