/**
 * Subagents API — live monitoring of the "子 agent 调用" half of the app.
 * The main agent spawns subagents via `delegate_task`; these RPCs expose the
 * live roster, per-session children, transcript tails, and interrupt/steer.
 */

import type { GatewayConnection } from "./connection.ts";
import type { RosterRow, SubagentInfo } from "./types.ts";

interface SubagentRowLike {
  subagent_id: string;
  parent_id: string;
  depth: number;
  goal: string;
  delegation_id: string;
  model: string;
  started_at: string;
  status: string;
  tool_count: number;
  last_tool: string;
  accepting_steer: boolean;
  child_session_id?: string;
}

export class SubagentsApi {
  private readonly conn: GatewayConnection;

  constructor(conn: GatewayConnection) {
    this.conn = conn;
  }

  /** App-wide feed: which sessions still have live children/background work. */
  async roster(assistant?: string): Promise<RosterRow[]> {
    const res = await this.conn.request<{ sessions?: RosterRow[] }>("subagent.roster", {
      profile: assistant ?? null,
    });
    return res.sessions ?? [];
  }

  /** Live children of one session, plus failed delegations. */
  async list(sessionId: string): Promise<{ subagents: SubagentInfo[]; delegations: unknown[] }> {
    const res = await this.conn.request<{ subagents?: SubagentRowLike[]; delegations?: unknown[] }>(
      "subagent.list",
      { session_id: sessionId },
    );
    return {
      subagents: (res.subagents ?? []).map((r) => ({
        subagentId: r.subagent_id,
        parentId: r.parent_id,
        depth: r.depth,
        goal: r.goal,
        delegationId: r.delegation_id,
        model: r.model,
        startedAt: r.started_at,
        status: r.status,
        toolCount: r.tool_count,
        lastTool: r.last_tool,
        acceptingSteer: r.accepting_steer,
        childSessionId: r.child_session_id,
      })),
      delegations: res.delegations ?? [],
    };
  }

  /** Tail of a live subagent's transcript. */
  async tail(sessionId: string, subagentId: string): Promise<{ available: boolean; text: string; truncated: boolean }> {
    return this.conn.request("subagent.tail", { session_id: sessionId, subagent_id: subagentId });
  }

  /** Stop a live subagent. */
  async interrupt(sessionId: string, subagentId: string): Promise<{ found: boolean }> {
    return this.conn.request("subagent.interrupt", { session_id: sessionId, subagent_id: subagentId });
  }
}
