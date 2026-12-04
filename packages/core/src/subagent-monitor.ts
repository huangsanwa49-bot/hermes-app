/**
 * SubagentMonitor — live view of one session's delegated children.
 *
 * `delegate_task` streams every subagent frame as a `subagent.*` event
 * (start → progress/thinking/tool → complete). This class subscribes, keys
 * records by `subagent_id`, folds each frame into a live snapshot, and calls
 * `onChange` whenever a record changes. It complements the pull APIs
 * (`subagent.list` / `subagent.roster`) with a push feed.
 */

import type { GatewayConnection } from "./connection.ts";

export interface SubagentLive {
  subagentId: string;
  parentId: string | null;
  childSessionId: string | null;
  goal: string;
  model: string | null;
  depth: number | null;
  status: string;
  toolCount: number | null;
  lastTool: string | null;
  toolPreview: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  summary: string | null;
  durationSeconds: number | null;
  taskIndex: number;
}

export interface SubagentMonitorCallbacks {
  onChange?(subagents: SubagentLive[]): void;
}

const TRACKED = [
  "subagent.start",
  "subagent.progress",
  "subagent.thinking",
  "subagent.tool",
  "subagent.complete",
] as const;

export class SubagentMonitor {
  private readonly conn: GatewayConnection;
  private readonly sessionId: string | null; // null = all sessions
  private readonly cb: SubagentMonitorCallbacks;
  private readonly records = new Map<string, SubagentLive>();
  private unsubs: Array<() => void> = [];

  constructor(conn: GatewayConnection, sessionId: string | null, cb: SubagentMonitorCallbacks) {
    this.conn = conn;
    this.sessionId = sessionId;
    this.cb = cb;
    this.subscribe();
  }

  get snapshot(): SubagentLive[] {
    return [...this.records.values()];
  }

  private subscribe(): void {
    for (const type of TRACKED) {
      this.unsubs.push(
        this.conn.on(type, (ev) => {
          if (this.sessionId !== null && ev.session_id !== this.sessionId) return;
          const p = ev.payload;
          if (!p) return;
          const id = p.subagent_id;
          if (typeof id !== "string" || id.length === 0) return;

          const prev = this.records.get(id);
          const record: SubagentLive = {
            subagentId: id,
            parentId: p.parent_id ?? prev?.parentId ?? null,
            childSessionId: p.child_session_id ?? prev?.childSessionId ?? null,
            goal: p.goal ?? prev?.goal ?? "",
            model: p.model ?? prev?.model ?? null,
            depth: p.depth ?? prev?.depth ?? null,
            status: p.status ?? prev?.status ?? "running",
            toolCount: p.tool_count ?? prev?.toolCount ?? null,
            lastTool: p.tool_name ?? prev?.lastTool ?? null,
            toolPreview: p.tool_preview ?? prev?.toolPreview ?? null,
            inputTokens: p.input_tokens ?? prev?.inputTokens ?? null,
            outputTokens: p.output_tokens ?? prev?.outputTokens ?? null,
            summary: p.summary ?? prev?.summary ?? null,
            durationSeconds: p.duration_seconds ?? prev?.durationSeconds ?? null,
            taskIndex: p.task_index ?? prev?.taskIndex ?? 0,
          };
          this.records.set(id, record);
          this.cb.onChange?.(this.snapshot);
        }),
      );
    }
  }

  close(): void {
    for (const u of this.unsubs) u();
    this.unsubs = [];
    this.records.clear();
  }
}
