/**
 * @hermes-app/core — UI-agnostic app core shared by the desktop and mobile apps.
 */

export { GatewayConnection } from "./connection.ts";
export { AssistantsApi } from "./assistants.ts";
export { SessionsApi } from "./sessions.ts";
export { SubagentsApi } from "./subagents.ts";
export { ChatStream } from "./chat.ts";
export type { ChatStreamCallbacks, TurnComplete, TurnStart } from "./chat.ts";
export { ModelsApi } from "./models.ts";
export type { ModelOptions, ModelProviderOption } from "./models.ts";
export { SubagentMonitor } from "./subagent-monitor.ts";
export type { SubagentLive, SubagentMonitorCallbacks } from "./subagent-monitor.ts";
export { AuthApi, generatePkce } from "./auth.ts";
export type { BearerToken, PasswordLoginOptions } from "./auth.ts";
export type { ConnectionState } from "@hermes-app/protocol";
export type {
  Assistant,
  AssistantDraft,
  AssistantPatch,
  GatewayConfig,
  RosterRow,
  SessionSummary,
  SubagentInfo,
} from "./types.ts";

import { GatewayConnection } from "./connection.ts";
import { AssistantsApi } from "./assistants.ts";
import { SessionsApi } from "./sessions.ts";
import { SubagentsApi } from "./subagents.ts";
import { ModelsApi } from "./models.ts";

/** One connected Hermes gateway with the full API surface attached. */
export class HermesApp {
  readonly connection: GatewayConnection;
  readonly assistants: AssistantsApi;
  readonly sessions: SessionsApi;
  readonly subagents: SubagentsApi;
  readonly models: ModelsApi;

  constructor(options?: { requestIdPrefix?: string; socketFactory?: (url: string) => WebSocket }) {
    this.connection = new GatewayConnection(options);
    this.assistants = new AssistantsApi(this.connection);
    this.sessions = new SessionsApi(this.connection);
    this.subagents = new SubagentsApi(this.connection);
    this.models = new ModelsApi(this.connection);
  }

  async connect(config: import("./types.ts").GatewayConfig): Promise<void> {
    await this.connection.connect(config);
  }

  close(): void {
    this.connection.close();
  }
}
