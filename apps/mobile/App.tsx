import { useCallback, useEffect, useRef, useState } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import {
  HermesApp,
  ChatStream,
  SubagentMonitor,
  type Assistant,
  type AssistantDraft,
  type ConnectionState,
  type SubagentLive,
} from "@hermes-app/core";
import { AssistantForm } from "./AssistantForm";

interface Msg {
  id: number;
  role: "user" | "assistant";
  text: string;
  done: boolean;
}

let nextMsgId = 1;

/* ── Connect screen ─────────────────────────────────────────────── */

function ConnectScreen({ onConnect, error }: { onConnect: (url: string, token: string) => void; error: string | null }) {
  const [url, setUrl] = useState("ws://10.0.2.2:9119/api/ws"); // Android emulator → host
  const [token, setToken] = useState("");
  return (
    <View style={styles.center}>
      <Text style={styles.title}>Hermes 助手</Text>
      <Text style={styles.hint}>连接一个 Hermes gateway</Text>
      <TextInput style={styles.input} value={url} onChangeText={setUrl} placeholder="ws://host:9119/api/ws" autoCapitalize="none" autoCorrect={false} />
      <TextInput style={styles.input} value={token} onChangeText={setToken} placeholder="会话 Token" secureTextEntry autoCapitalize="none" autoCorrect={false} />
      <TouchableOpacity style={styles.button} onPress={() => onConnect(url, token)}>
        <Text style={styles.buttonText}>连接</Text>
      </TouchableOpacity>
      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

/* ── Assistant list ─────────────────────────────────────────────── */

function AssistantList({ assistants, onPick, onNew }: { assistants: Assistant[]; onPick: (a: Assistant) => void; onNew: () => void }) {
  return (
    <View style={styles.shell}>
      <View style={styles.screenHead}>
        <Text style={styles.screenTitle}>助手</Text>
        <TouchableOpacity style={styles.newBtn} onPress={onNew}>
          <Text style={styles.newBtnText}>＋ 新建</Text>
        </TouchableOpacity>
      </View>
      <FlatList
        data={assistants}
        keyExtractor={(a) => a.name}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.assistant} onPress={() => onPick(item)}>
            <Text style={styles.assistantName}>{item.displayName || item.name}</Text>
            <Text style={styles.assistantMeta}>{item.model ?? "—"}</Text>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

/* ── Subagent strip ─────────────────────────────────────────────── */

function SubagentStrip({ subagents, onInterrupt }: { subagents: SubagentLive[]; onInterrupt: (id: string) => void }) {
  if (subagents.length === 0) return null;
  return (
    <View style={styles.subagentStrip}>
      <Text style={styles.subagentTitle}>子 agent</Text>
      <ScrollView style={{ maxHeight: 120 }} nestedScrollEnabled>
        {subagents.map((s) => (
          <View key={s.subagentId} style={styles.subagentRow}>
            <View style={[styles.dot, { backgroundColor: STATUS_COLOR[s.status] ?? "#6b7280" }]} />
            <Text style={styles.subagentGoal} numberOfLines={1}>{s.goal || s.subagentId}</Text>
            <Text style={styles.subagentMeta}>{s.toolCount ?? 0}工具</Text>
            {s.status === "running" && (
              <TouchableOpacity onPress={() => onInterrupt(s.subagentId)}>
                <Text style={styles.stop}>停止</Text>
              </TouchableOpacity>
            )}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const STATUS_COLOR: Record<string, string> = {
  running: "#2563eb",
  completed: "#16a34a",
  failed: "#dc2626",
  error: "#dc2626",
  timeout: "#dc2626",
  interrupted: "#d97706",
};

/* ── Root app ───────────────────────────────────────────────────── */

export default function App() {
  const appRef = useRef<HermesApp | null>(null);
  const streamRef = useRef<ChatStream | null>(null);
  const monitorRef = useRef<SubagentMonitor | null>(null);
  const listRef = useRef<FlatList<Msg>>(null);

  const [state, setState] = useState<ConnectionState>("idle");
  const [assistants, setAssistants] = useState<Assistant[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Assistant | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [subagents, setSubagents] = useState<SubagentLive[]>([]);
  const [draft, setDraft] = useState("");
  const [showForm, setShowForm] = useState(false);

  if (appRef.current === null) {
    appRef.current = new HermesApp({ requestIdPrefix: "mobile" });
    appRef.current.connection.onState(setState);
  }

  const connect = useCallback(async (wsUrl: string, token: string) => {
    setError(null);
    try {
      await appRef.current!.connect({ wsUrl, token });
      setAssistants(await appRef.current!.assistants.list());
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, []);

  useEffect(() => {
    return () => {
      streamRef.current?.close();
      monitorRef.current?.close();
      appRef.current?.close();
    };
  }, []);

  async function pickAssistant(a: Assistant) {
    streamRef.current?.close();
    monitorRef.current?.close();
    setSelected(a);
    setSessionId(null);
    setMessages([]);
    setSubagents([]);
    const s = await appRef.current!.sessions.create(a.name);
    setSessionId(s.sessionId);
    monitorRef.current = new SubagentMonitor(appRef.current!.connection, s.sessionId, {
      onChange: (subs) => setSubagents(subs),
    });
  }

  function backToList() {
    streamRef.current?.close();
    monitorRef.current?.close();
    setSelected(null);
    setSessionId(null);
    setMessages([]);
    setSubagents([]);
  }

  async function send() {
    const app = appRef.current;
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
      await app.sessions.submit(sessionId, text, selected?.name);
    } catch (err) {
      setMessages((m) => [...m, { id: nextMsgId++, role: "assistant", text: `错误：${err instanceof Error ? err.message : String(err)}`, done: true }]);
    }
  }

  if (state !== "open") {
    return (
      <>
        <StatusBar style="auto" />
        <ConnectScreen onConnect={connect} error={error} />
      </>
    );
  }

  async function createAssistant(draft: AssistantDraft) {
    await appRef.current!.assistants.create(draft);
    setAssistants(await appRef.current!.assistants.list());
    setShowForm(false);
  }

  if (!selected) {
    return (
      <>
        <StatusBar style="auto" />
        <AssistantList assistants={assistants} onPick={pickAssistant} onNew={() => setShowForm(true)} />
        <AssistantForm visible={showForm} onCreate={createAssistant} onCancel={() => setShowForm(false)} />
      </>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <StatusBar style="auto" />
      <View style={styles.chatHeader}>
        <TouchableOpacity onPress={backToList}>
          <Text style={styles.back}>‹ 助手</Text>
        </TouchableOpacity>
        <Text style={styles.chatTitle} numberOfLines={1}>{selected.displayName || selected.name}</Text>
      </View>
      <FlatList
        ref={listRef}
        style={styles.messages}
        data={messages}
        keyExtractor={(m) => String(m.id)}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
        renderItem={({ item }) => (
          <View style={[styles.msg, item.role === "user" ? styles.msgUser : styles.msgAssistant]}>
            <Text style={[styles.msgText, item.role === "user" && styles.msgTextUser]}>
              {item.text}
              {!item.done && <Text style={styles.caret}> ▍</Text>}
            </Text>
          </View>
        )}
        ListEmptyComponent={<Text style={styles.empty}>开始对话吧。</Text>}
      />
      <SubagentStrip
        subagents={subagents}
        onInterrupt={(id) => { if (sessionId) appRef.current?.subagents.interrupt(sessionId, id); }}
      />
      <View style={styles.composer}>
        <TextInput
          style={styles.composerInput}
          value={draft}
          onChangeText={setDraft}
          placeholder="输入消息…"
          multiline
          onSubmitEditing={send}
          blurOnSubmit={false}
        />
        <TouchableOpacity style={styles.send} onPress={send}>
          <Text style={styles.sendText}>发送</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", padding: 24, gap: 12 },
  title: { fontSize: 22, fontWeight: "700", textAlign: "center" },
  hint: { color: "#888", textAlign: "center" },
  input: { borderWidth: 1, borderColor: "#ccc", borderRadius: 8, padding: 10, fontSize: 15 },
  button: { backgroundColor: "#2563eb", borderRadius: 8, padding: 12, alignItems: "center" },
  buttonText: { color: "#fff", fontSize: 15, fontWeight: "600" },
  error: { color: "#dc2626" },

  shell: { flex: 1, paddingTop: 60, padding: 16 },
  screenHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  screenTitle: { fontSize: 22, fontWeight: "700" },
  newBtn: { backgroundColor: "#2563eb", borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
  newBtnText: { color: "#fff", fontSize: 14, fontWeight: "600" },
  assistant: { padding: 14, borderRadius: 10, marginBottom: 8, backgroundColor: "#f3f4f6" },
  assistantName: { fontSize: 16, fontWeight: "600" },
  assistantMeta: { fontSize: 13, color: "#6b7280" },

  chatHeader: { flexDirection: "row", alignItems: "center", paddingTop: 56, paddingHorizontal: 16, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: "#e5e7eb", gap: 8 },
  back: { color: "#2563eb", fontSize: 16 },
  chatTitle: { flex: 1, fontSize: 16, fontWeight: "700" },

  messages: { flex: 1, padding: 12 },
  msg: { maxWidth: "80%", padding: 10, borderRadius: 12, marginBottom: 8 },
  msgUser: { alignSelf: "flex-end", backgroundColor: "#2563eb" },
  msgAssistant: { alignSelf: "flex-start", backgroundColor: "#f3f4f6" },
  msgText: { fontSize: 15, lineHeight: 20, color: "#111" },
  msgTextUser: { color: "#fff" },
  caret: { color: "#2563eb" },
  empty: { color: "#888", textAlign: "center", marginTop: 24 },

  subagentStrip: { borderTopWidth: 1, borderTopColor: "#e5e7eb", padding: 10, backgroundColor: "#fafafa" },
  subagentTitle: { fontSize: 11, fontWeight: "700", color: "#6b7280", marginBottom: 4, textTransform: "uppercase", letterSpacing: 1 },
  subagentRow: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 4 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  subagentGoal: { flex: 1, fontSize: 13, fontWeight: "600" },
  subagentMeta: { fontSize: 11, color: "#6b7280" },
  stop: { color: "#dc2626", fontSize: 12, fontWeight: "600" },

  composer: { flexDirection: "row", gap: 8, padding: 10, borderTopWidth: 1, borderTopColor: "#e5e7eb", alignItems: "flex-end" },
  composerInput: { flex: 1, borderWidth: 1, borderColor: "#ccc", borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8, fontSize: 15, maxHeight: 120 },
  send: { backgroundColor: "#2563eb", borderRadius: 20, paddingHorizontal: 16, paddingVertical: 8 },
  sendText: { color: "#fff", fontSize: 14, fontWeight: "600" },
});
