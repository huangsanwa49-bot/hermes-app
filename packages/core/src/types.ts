/**
 * App-level domain types. Thin wrappers over the generated gateway contract;
 * everything here maps 1:1 onto a Hermes backend concept — no new store.
 *
 * The central mapping: an **assistant** is a Hermes **profile**. A profile
 * already carries its own model, provider, SOUL (system prompt), skills,
 * credentials and sessions; the gateway's `profiles.*` RPCs are the CRUD.
 */

/** One assistant = one Hermes profile. */
export interface Assistant {
  /** Profile id (directory name under ~/.hermes/profiles/). */
  name: string;
  displayName: string;
  description: string;
  /** System prompt — the profile's SOUL.md. */
  soul: string;
  model: string | null;
  provider: string | null;
  isDefault: boolean;
  skillCount: number;
  hasAvatar: boolean;
  /** Id of the newest human-facing session, if any. */
  lastSessionId?: string;
}

/** Fields the "new assistant" form collects → `profiles.create`. */
export interface AssistantDraft {
  name: string;
  description?: string;
  soul?: string;
  model?: string;
  provider?: string;
  /** Clone an existing profile as the starting point. */
  cloneFrom?: string;
  /** Clone only config (not full state) when cloning. */
  cloneConfig?: boolean;
}

/** Fields the "edit assistant" form collects → `profiles.configure`. */
export interface AssistantPatch {
  description?: string;
  soul?: string;
  model?: string;
  provider?: string;
}

/** One live subagent row (from `subagent.list`). */
export interface SubagentInfo {
  subagentId: string;
  parentId: string;
  depth: number;
  goal: string;
  delegationId: string;
  model: string;
  startedAt: string;
  status: string;
  toolCount: number;
  lastTool: string;
  acceptingSteer: boolean;
  childSessionId?: string;
}

/** App-wide subagent/background work presence per session (from `subagent.roster`). */
export interface RosterRow {
  sessionId: string;
  subagents: number;
  background: number;
}

/** A chat session summary (from `session.list`). */
export interface SessionSummary {
  id: string;
  title?: string;
  updatedAt?: number;
  model?: string | null;
  profileName?: string;
}

/** Connection configuration resolved from the environment / user input. */
export interface GatewayConfig {
  /** ws(s):// URL of the gateway `/api/ws` endpoint. */
  wsUrl: string;
  /** Loopback session token (`?token=`), or gated access token / ticket. */
  token: string;
}
