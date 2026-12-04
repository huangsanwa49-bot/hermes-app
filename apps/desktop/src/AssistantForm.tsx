import { useEffect, useState } from "react";
import type { Assistant, AssistantDraft, ModelOptions } from "@hermes-app/core";

interface Props {
  assistants: Assistant[];
  listModelOptions: () => Promise<ModelOptions>;
  onCreate: (draft: AssistantDraft) => Promise<void>;
  onCancel: () => void;
}

/** "New assistant" form → `profiles.create`. */
export function AssistantForm({ assistants, listModelOptions, onCreate, onCancel }: Props) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [soul, setSoul] = useState("");
  const [cloneFrom, setCloneFrom] = useState("");
  const [provider, setProvider] = useState("");
  const [model, setModel] = useState("");
  const [modelOptions, setModelOptions] = useState<ModelOptions | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listModelOptions().then(setModelOptions).catch(() => setModelOptions(null));
  }, [listModelOptions]);

  const providers = modelOptions?.providers ?? [];
  const models = providers.find((p) => p.slug === provider)?.models ?? [];

  async function submit() {
    if (!name.trim()) {
      setError("名称不能为空");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onCreate({
        name: name.trim(),
        description: description.trim() || undefined,
        soul: soul.trim() || undefined,
        model: model || undefined,
        provider: provider || undefined,
        cloneFrom: cloneFrom || undefined,
        cloneConfig: !!cloneFrom,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  }

  return (
    <div style={styles.overlay} onClick={onCancel}>
      <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
        <h2 style={styles.title}>新建助手</h2>

        <label style={styles.label}>
          名称 *
          <input style={styles.input} value={name} onChange={(e) => setName(e.target.value)} placeholder="例如：code-reviewer" autoFocus />
        </label>

        <label style={styles.label}>
          描述
          <input style={styles.input} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="一句话说明它擅长什么（主 agent 靠这个选它）" />
        </label>

        <label style={styles.label}>
          人设 / 系统提示（SOUL）
          <textarea style={styles.textarea} value={soul} onChange={(e) => setSoul(e.target.value)} rows={6} placeholder="告诉助手它是谁、怎么工作……" />
        </label>

        <label style={styles.label}>
          从现有助手克隆（可选）
          <select style={styles.input} value={cloneFrom} onChange={(e) => setCloneFrom(e.target.value)}>
            <option value="">全新创建</option>
            {assistants.map((a) => (
              <option key={a.name} value={a.name}>{a.displayName || a.name}</option>
            ))}
          </select>
        </label>

        <label style={styles.label}>
          供应商
          <select style={styles.input} value={provider} onChange={(e) => { setProvider(e.target.value); setModel(""); }}>
            <option value="">继承默认</option>
            {providers.map((p) => (
              <option key={p.slug} value={p.slug}>{p.name} ({p.slug})</option>
            ))}
          </select>
        </label>

        <label style={styles.label}>
          模型
          <select style={styles.input} value={model} onChange={(e) => setModel(e.target.value)} disabled={!provider}>
            <option value="">{provider ? "继承该供应商默认" : "先选供应商"}</option>
            {models.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </label>

        {error && <p style={styles.error}>{error}</p>}

        <div style={styles.actions}>
          <button style={styles.cancel} onClick={onCancel}>取消</button>
          <button style={styles.submit} onClick={submit} disabled={busy}>
            {busy ? "创建中…" : "创建"}
          </button>
        </div>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  overlay: { position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100 },
  modal: { background: "#fff", borderRadius: 12, padding: 24, width: 480, maxHeight: "90vh", overflowY: "auto", display: "flex", flexDirection: "column", gap: 12, boxShadow: "0 20px 60px rgba(0,0,0,0.3)" },
  title: { margin: 0, fontSize: 18 },
  label: { display: "flex", flexDirection: "column", gap: 4, fontSize: 13, fontWeight: 600 },
  input: { padding: "8px 10px", borderRadius: 6, border: "1px solid #ccc", fontSize: 14, width: "100%", boxSizing: "border-box" },
  textarea: { padding: "8px 10px", borderRadius: 6, border: "1px solid #ccc", fontSize: 14, width: "100%", boxSizing: "border-box", fontFamily: "system-ui", resize: "vertical" },
  actions: { display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 4 },
  cancel: { padding: "8px 16px", borderRadius: 6, border: "1px solid #ccc", background: "#fff", fontSize: 14, cursor: "pointer" },
  submit: { padding: "8px 16px", borderRadius: 6, border: "none", background: "#2563eb", color: "#fff", fontSize: 14, cursor: "pointer" },
  error: { color: "#dc2626", fontSize: 13, margin: 0 },
};
