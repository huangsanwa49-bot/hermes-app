import { useState } from "react";
import type { SubagentLive } from "@hermes-app/core";

interface Props {
  subagents: SubagentLive[];
  onInterrupt: (subagentId: string) => void;
}

const STATUS_COLOR: Record<string, string> = {
  running: "#2563eb",
  completed: "#16a34a",
  failed: "#dc2626",
  error: "#dc2626",
  timeout: "#dc2626",
  interrupted: "#d97706",
};

/** Live list of a session's delegated subagents. */
export function SubagentPanel({ subagents, onInterrupt }: Props) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const running = subagents.filter((s) => s.status === "running").length;

  if (subagents.length === 0) return null;

  return (
    <div style={styles.panel}>
      <div style={styles.head}>
        <span style={styles.headTitle}>子 agent</span>
        <span style={styles.headBadge}>{running > 0 ? `${running} 运行中` : `${subagents.length} 个`}</span>
      </div>
      {subagents.map((s) => (
        <div key={s.subagentId} style={styles.row}>
          <div style={styles.rowHead}>
            <span style={{ ...styles.dot, background: STATUS_COLOR[s.status] ?? "#6b7280" }} />
            <span style={styles.goal}>{s.goal || s.subagentId}</span>
            {s.status === "running" && (
              <button style={styles.interrupt} onClick={() => onInterrupt(s.subagentId)}>停止</button>
            )}
          </div>
          <div style={styles.meta}>
            <span>{s.model ?? "—"}</span>
            <span>· {s.toolCount ?? 0} 工具</span>
            {s.outputTokens != null && <span>· {s.outputTokens} tok</span>}
            {s.durationSeconds != null && <span>· {Math.round(s.durationSeconds)}s</span>}
          </div>
          {s.summary && (
            <>
              <button style={styles.summaryToggle} onClick={() => setExpanded((e) => ({ ...e, [s.subagentId]: !e[s.subagentId] }))}>
                {expanded[s.subagentId] ? "收起结果 ▴" : "查看结果 ▾"}
              </button>
              {expanded[s.subagentId] && <pre style={styles.summary}>{summarize(s.summary)}</pre>}
            </>
          )}
        </div>
      ))}
    </div>
  );
}

/** The summary is often a JSON envelope; surface its text content for display. */
function summarize(raw: string): string {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const inner = typeof parsed.summary === "string" ? parsed.summary : null;
    return (inner ?? raw).slice(0, 2000);
  } catch {
    return raw.slice(0, 2000);
  }
}

const styles: Record<string, React.CSSProperties> = {
  panel: { borderTop: "1px solid #e5e7eb", padding: 12, maxHeight: 240, overflowY: "auto", background: "#fafafa" },
  head: { display: "flex", alignItems: "center", gap: 8, marginBottom: 8 },
  headTitle: { fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, color: "#6b7280" },
  headBadge: { fontSize: 11, color: "#2563eb", background: "#e0e7ff", padding: "2px 8px", borderRadius: 10 },
  row: { padding: "8px 0", borderBottom: "1px solid #f0f0f0" },
  rowHead: { display: "flex", alignItems: "center", gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, flexShrink: 0 },
  goal: { flex: 1, fontSize: 13, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
  interrupt: { padding: "2px 8px", borderRadius: 4, border: "1px solid #dc2626", background: "#fff", color: "#dc2626", fontSize: 11, cursor: "pointer" },
  meta: { fontSize: 11, color: "#6b7280", marginTop: 2, display: "flex", gap: 4, flexWrap: "wrap" },
  summaryToggle: { marginTop: 4, padding: 0, border: "none", background: "none", color: "#2563eb", fontSize: 11, cursor: "pointer" },
  summary: { margin: "6px 0 0", padding: 8, background: "#fff", border: "1px solid #e5e7eb", borderRadius: 6, fontSize: 12, whiteSpace: "pre-wrap", maxHeight: 160, overflowY: "auto" },
};
