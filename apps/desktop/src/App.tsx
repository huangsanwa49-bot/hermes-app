import { useRef, useState } from "react";
import { useHermes } from "./useHermes.ts";
import { ChatStream, SubagentMonitor, type Assistant, type SubagentLive } from "@hermes-app/core";
import { AssistantForm } from "./AssistantForm.tsx";
import { EditAssistantForm } from "./EditAssistantForm.tsx";
import { SubagentPanel } from "./SubagentPanel.tsx";

interface Msg {
  id: number;
  role: "user" | "assistant";
  text: string;
  done: boolean;
}

let nextMsgId = 1;

declare global {
  interface Window {
    hermesAuth?: { passwordLogin: (opts: { baseUrl: string; username: string; password: string }) => Promise<{ access_token: string }> };
  }
}

/** Connect screen: loopback token or remote (gated) password sign-in. */
function ConnectScreen({ onConnect, error }: { onConnect: (url: string, token: string) => void; error: string | null }) {
  const [mode, setMode] = useState<"token" | "password">("token");
  const [url, setUrl] = useState("ws://127.0.0.1:9119/api/ws");
  const [token, setToken] = useState("");
  const [baseUrl, setBaseUrl] = useState("https://host:9119");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function connectPassword() {
    if (!window.hermesAuth) {
      onConnect("", "");
      return;
    }
    setBusy(true);
    try {
      const { access_token } = await window.hermesAuth.passwordLogin({ baseUrl, username, password });
      const wsUrl = baseUrl.replace(/^http/, "ws").replace(/\/+$/, "") + "/api/ws";
      onConnect(wsUrl, access_token);
    } catch (err) {
      setBusy(false);
      // surface via the shared error prop by re-throwing through a connect with empty creds
      alert(`登录失败：${err instanceof Error ? err.message : String(err)}`);
    }
  }

  return (
    <div style={styles.center}>
      <h1>Hermes 助手</h1>
      <p style={styles.hint}>连接一个 Hermes gateway（本地或远程）。</p>
      <div style={styles.modeTabs}>
        <button style={{ ...styles.modeTab, ...(mode === "token" ? styles.modeTabActive : {}) }} onClick={() => setMode("token")}>Token</button>
        <button style={{ ...styles.modeTab, ...(mode === "password" ? styles.modeTabActive : {}) }} onClick={() => setMode("password")}>密码登录</button>
      </div>
      {mode === "token" ? (
        <>
          <label style={styles.label}>
            Gateway WebSocket
            <input style={styles.input} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="ws://host:9119/api/ws" />
          </label>
          <label style={styles.label}>
            会话 Token
            <input style={styles.input} type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="gateway session token" />
          </label>
          <button style={styles.button} onClick={() => onConnect(url, token)}>连接</button>
        </>
      ) : (
        <>
          <label style={styles.label}>
            Dashboard 地址
            <input style={styles.input} value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="https://host:9119" />
          </label>
          <label style={styles.label}>
            用户名
            <input style={styles.input} value={username} onChange={(e) => setUsername(e.target.value)} autoCapitalize="none" />
          </label>
          <label style={styles.label}>
            密码
            <input style={styles.input} type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          <button style={styles.button} onClick={connectPassword} disabled={busy}>{busy ? "登录中…" : "登录并连接"}</button>
          <p style={styles.hint}>远程访问需在 Hermes 侧配置 basic 鉴权（HERMES_DASHBOARD_BASIC_AUTH_*）并绑定非 loopback 地址。</p>
        </>
      )}
      {error && <p style={styles.error}>{error}</p>}
    </div>
  );
}

export function App() {
  const { app, state, assistants, error, connect, createSession, submit, createAssistant, listModelOptions, interruptSubagent, assistantSoul, updateAssistant, deleteAssistant } = useHermes();
  const [selected, setSelected] = useState<Assistant | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [subagents, setSubagents] = useState<SubagentLive[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Assistant | null>(null);
  const streamRef = useRef<ChatStream | null>(null);
  const monitorRef = useRef<SubagentMonitor | null>(null);

  if (state !== "open") {
    return <ConnectScreen onConnect={connect} error={error} />;
  }

  async function pickAssistant(a: Assistant) {
    streamRef.current?.close();
    monitorRef.current?.close();
    setSelected(a);
    setSessionId(null);
    setMessages([]);
    setSubagents([]);
    const s = await createSession(a.name);
    setSessionId(s.sessionId);
    if (app) {
      monitorRef.current = new SubagentMonitor(app.connection, s.sessionId, {
        onChange: (subs) => setSubagents(subs),
      });
    }
  }

  async function send() {
    if (!app || !sessionId || !draft.trim()) return;
    const text = draft.trim();
    setDraft("");
    setMessages((m) => [...m, { id: nextMsgId++, role: "user", text, done: true }]);

    streamRef.current?.close();
    streamRef.current = new ChatStream(app.connection, sessionId, {
      onTurnStart() {
        setMessages((m) => [...m, { id: nextMsgId++, role: "assistant", text: "", done: false }]);
      },
      onDelta(chunk) {
        setMessages((m) => {
          const next = [...m];
          const last = next[next.length - 1];
          if (last && last.role === "assistant" && !last.done) {
            next[next.length - 1] = { ...last, text: last.text + chunk };
          }
          return next;
        });
      },
      onComplete({ text: full, error: turnError }) {
        setMessages((m) => {
          const next = [...m];
          const last = next[next.length - 1];
          if (last && last.role === "assistant") {
            next[next.length - 1] = { ...last, text: turnError ? `错误：${turnError}` : full || last.text, done: true };
          }
          return next;
        });
      },
    });

    try {
      await submit(sessionId, text, selected?.name);
    } catch (err) {
      setMessages((m) => [...m, { id: nextMsgId++, role: "assistant", text: `错误：${err instanceof Error ? err.message : String(err)}`, done: true }]);
    }
  }

  return (
    <div style={styles.shell}>
      <aside style={styles.sidebar}>
        <div style={styles.sidebarHead}>
          <h2 style={styles.sidebarTitle}>助手</h2>
          <button style={styles.newButton} onClick={() => setShowForm(true)}>＋ 新建</button>
        </div>
        {assistants.map((a) => (
          <div key={a.name} style={{ ...styles.assistant, ...(selected?.name === a.name ? styles.assistantActive : {}) }}>
            <button style={styles.assistantMain} onClick={() => pickAssistant(a)}>
              <div style={styles.assistantName}>{a.displayName || a.name}</div>
              <div style={styles.assistantMeta}>{a.model ?? "—"}</div>
            </button>
            <button style={styles.assistantEdit} onClick={() => setEditing(a)}>✎</button>
          </div>
        ))}
      </aside>
      <main style={styles.main}>
        {selected ? (
          <>
            <header style={styles.header}>与 {selected.displayName || selected.name} 对话</header>
            <div style={styles.messages}>
              {messages.map((m) => (
                <div key={m.id} style={{ ...styles.message, ...(m.role === "user" ? styles.messageUser : styles.messageAssistant) }}>
                  <div style={styles.messageRole}>{m.role === "user" ? "我" : selected.displayName || selected.name}</div>
                  <div style={styles.messageText}>
                    {m.text}
                    {!m.done && <span style={styles.caret}>▍</span>}
                  </div>
                </div>
              ))}
              {messages.length === 0 && <p style={styles.hint}>开始对话吧。</p>}
            </div>
            <div style={styles.composer}>
              <input style={styles.input} value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} placeholder="输入消息，回车发送…" />
              <button style={styles.button} onClick={send}>发送</button>
            </div>
            <SubagentPanel
              subagents={subagents}
              onInterrupt={(subagentId) => {
                if (sessionId) interruptSubagent(sessionId, subagentId);
              }}
            />
          </>
        ) : (
          <p style={styles.hint}>选择左侧的助手开始对话。</p>
        )}
      </main>
      {showForm && (
        <AssistantForm
          assistants={assistants}
          listModelOptions={listModelOptions}
          onCreate={async (d) => {
            await createAssistant(d);
            setShowForm(false);
          }}
          onCancel={() => setShowForm(false)}
        />
      )}
      {editing && (
        <EditAssistantForm
          assistant={editing}
          loadSoul={assistantSoul}
          onSave={async (patch) => {
            await updateAssistant(editing.name, patch);
            setEditing(null);
          }}
          onDelete={async () => {
            await deleteAssistant(editing.name);
            setEditing(null);
            if (selected?.name === editing.name) setSelected(null);
          }}
          onCancel={() => setEditing(null)}
        />
      )}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  center: { display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100vh", gap: 12, fontFamily: "system-ui" },
  hint: { color: "#888", fontSize: 13 },
  modeTabs: { display: "flex", gap: 4, background: "#f3f4f6", padding: 4, borderRadius: 8 },
  modeTab: { padding: "6px 16px", borderRadius: 6, border: "none", background: "transparent", fontSize: 13, cursor: "pointer" },
  modeTabActive: { background: "#fff", boxShadow: "0 1px 3px rgba(0,0,0,0.1)", fontWeight: 600 },
  label: { display: "flex", flexDirection: "column", gap: 4, width: 360, fontSize: 13, fontWeight: 600 },
  input: { padding: "8px 10px", borderRadius: 6, border: "1px solid #ccc", fontSize: 14, width: "100%", boxSizing: "border-box" },
  button: { padding: "8px 16px", borderRadius: 6, border: "none", background: "#2563eb", color: "#fff", fontSize: 14, cursor: "pointer" },
  error: { color: "#dc2626", fontSize: 13, maxWidth: 360 },
  shell: { display: "flex", height: "100vh", fontFamily: "system-ui" },
  sidebar: { width: 260, borderRight: "1px solid #e5e7eb", padding: 16, overflowY: "auto", background: "#f9fafb" },
  sidebarHead: { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  sidebarTitle: { fontSize: 14, textTransform: "uppercase", letterSpacing: 1, color: "#6b7280", margin: 0 },
  newButton: { padding: "4px 10px", borderRadius: 6, border: "none", background: "#2563eb", color: "#fff", fontSize: 12, cursor: "pointer" },
  assistant: { display: "flex", alignItems: "center", borderRadius: 8, marginBottom: 6 },
  assistantActive: { background: "#e0e7ff" },
  assistantMain: { flex: 1, textAlign: "left", padding: "10px 12px", border: "none", background: "transparent", cursor: "pointer" },
  assistantEdit: { border: "none", background: "transparent", color: "#9ca3af", cursor: "pointer", padding: "6px 10px", fontSize: 14 },
  assistantName: { fontSize: 14, fontWeight: 600 },
  assistantMeta: { fontSize: 12, color: "#6b7280" },
  main: { flex: 1, display: "flex", flexDirection: "column" },
  header: { padding: 16, borderBottom: "1px solid #e5e7eb", fontWeight: 600 },
  messages: { flex: 1, padding: 16, overflowY: "auto", display: "flex", flexDirection: "column", gap: 10 },
  message: { padding: "10px 14px", borderRadius: 10, maxWidth: "78%", whiteSpace: "pre-wrap" as const },
  messageUser: { alignSelf: "flex-end", background: "#2563eb", color: "#fff" },
  messageAssistant: { alignSelf: "flex-start", background: "#f3f4f6", color: "#111" },
  messageRole: { fontSize: 11, opacity: 0.7, marginBottom: 4, fontWeight: 600 },
  messageText: { fontSize: 14, lineHeight: 1.5 },
  caret: { display: "inline-block", animation: "blink 1s step-end infinite", color: "#2563eb" },
  composer: { display: "flex", gap: 8, padding: 12, borderTop: "1px solid #e5e7eb" },
};
