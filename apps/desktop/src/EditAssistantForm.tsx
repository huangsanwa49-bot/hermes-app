import { useEffect, useState } from "react";
import type { Assistant, AssistantPatch } from "@hermes-app/core";

interface Props {
  assistant: Assistant;
  loadSoul: (name: string) => Promise<string>;
  onSave: (patch: AssistantPatch) => Promise<void>;
  onDelete: () => void;
  onCancel: () => void;
}

/** Edit an assistant (description / SOUL / model / provider) + delete. */
export function EditAssistantForm({ assistant, loadSoul, onSave, onDelete, onCancel }: Props) {
  const [description, setDescription] = useState(assistant.description);
  const [soul, setSoul] = useState("");
  const [model, setModel] = useState(assistant.model ?? "");
  const [provider, setProvider] = useState(assistant.provider ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    loadSoul(assistant.name).then(setSoul).catch(() => {});
  }, [assistant.name, loadSoul]);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await onSave({
        description: description.trim() || undefined,
        soul: soul.trim() || undefined,
        model: model.trim() || undefined,
        provider: provider.trim() || undefined,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  }

  return (
    <div style={styles.overlay} onClick={onCancel}>
      <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
        <h2 style={styles.title}>编辑助手 · {assistant.displayName || assistant.name}</h2>

        <label style={styles.label}>
          描述
          <input style={styles.input} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="一句话说明它擅长什么" />
        </label>

        <label style={styles.label}>
          人设 / 系统提示（SOUL）
          <textarea style={styles.textarea} value={soul} onChange={(e) => setSoul(e.target.value)} rows={6} />
        </label>

        <label style={styles.label}>
          供应商
          <input style={styles.input} value={provider} onChange={(e) => setProvider(e.target.value)} placeholder="留空继承默认" />
        </label>

        <label style={styles.label}>
          模型
          <input style={styles.input} value={model} onChange={(e) => setModel(e.target.value)} placeholder="留空继承默认" />
        </label>

        {error && <p style={styles.error}>{error}</p>}

        <div style={styles.actions}>
          {confirmDelete ? (
            <>
              <span style={styles.deleteConfirm}>确定删除？此操作不可撤销</span>
              <button style={styles.deleteBtn} onClick={onDelete}>确认删除</button>
              <button style={styles.cancel} onClick={() => setConfirmDelete(false)}>取消</button>
            </>
          ) : (
            <>
              <button style={styles.deleteBtn} onClick={() => setConfirmDelete(true)}>删除</button>
              <span style={{ flex: 1 }} />
              <button style={styles.cancel} onClick={onCancel}>取消</button>
              <button style={styles.submit} onClick={save} disabled={busy}>{busy ? "保存中…" : "保存"}</button>
            </>
          )}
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
  actions: { display: "flex", alignItems: "center", gap: 8, marginTop: 4 },
  deleteConfirm: { color: "#dc2626", fontSize: 13, fontWeight: 600 },
  cancel: { padding: "8px 16px", borderRadius: 6, border: "1px solid #ccc", background: "#fff", fontSize: 14, cursor: "pointer" },
  submit: { padding: "8px 16px", borderRadius: 6, border: "none", background: "#2563eb", color: "#fff", fontSize: 14, cursor: "pointer" },
  deleteBtn: { padding: "8px 16px", borderRadius: 6, border: "1px solid #dc2626", background: "#fff", color: "#dc2626", fontSize: 14, cursor: "pointer" },
  error: { color: "#dc2626", fontSize: 13, margin: 0 },
};
