import { useState } from "react";
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import type { AssistantDraft } from "@hermes-app/core";

interface Props {
  visible: boolean;
  onCreate: (draft: AssistantDraft) => Promise<void>;
  onCancel: () => void;
}

/** Mobile "new assistant" form → `profiles.create`. */
export function AssistantForm({ visible, onCreate, onCancel }: Props) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [soul, setSoul] = useState("");
  const [model, setModel] = useState("");
  const [provider, setProvider] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
        model: model.trim() || undefined,
        provider: provider.trim() || undefined,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onCancel}>
      <View style={styles.overlay}>
        <View style={styles.modal}>
          <Text style={styles.title}>新建助手</Text>
          <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled">
            <Text style={styles.label}>名称 *</Text>
            <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="例如：code-reviewer" autoFocus autoCapitalize="none" autoCorrect={false} />

            <Text style={styles.label}>描述</Text>
            <TextInput style={styles.input} value={description} onChangeText={setDescription} placeholder="一句话说明它擅长什么" />

            <Text style={styles.label}>人设 / 系统提示（SOUL）</Text>
            <TextInput style={[styles.input, styles.textarea]} value={soul} onChangeText={setSoul} placeholder="告诉助手它是谁、怎么工作…" multiline numberOfLines={6} textAlignVertical="top" />

            <Text style={styles.label}>供应商（可选）</Text>
            <TextInput style={styles.input} value={provider} onChangeText={setProvider} placeholder="如 custom:10r，留空继承默认" autoCapitalize="none" autoCorrect={false} />

            <Text style={styles.label}>模型（可选）</Text>
            <TextInput style={styles.input} value={model} onChangeText={setModel} placeholder="如 ds/deepseek-v4.1-flash，留空继承默认" autoCapitalize="none" autoCorrect={false} />

            {error && <Text style={styles.error}>{error}</Text>}
          </ScrollView>
          <View style={styles.actions}>
            <TouchableOpacity style={styles.cancel} onPress={onCancel}>
              <Text style={styles.cancelText}>取消</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.submit} onPress={submit} disabled={busy}>
              <Text style={styles.submitText}>{busy ? "创建中…" : "创建"}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" },
  modal: { backgroundColor: "#fff", borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 20, maxHeight: "85%" },
  title: { fontSize: 18, fontWeight: "700", marginBottom: 12 },
  label: { fontSize: 13, fontWeight: "600", marginTop: 10, marginBottom: 4 },
  input: { borderWidth: 1, borderColor: "#ccc", borderRadius: 8, padding: 10, fontSize: 15 },
  textarea: { minHeight: 100 },
  error: { color: "#dc2626", marginTop: 8 },
  actions: { flexDirection: "row", justifyContent: "flex-end", gap: 8, marginTop: 12 },
  cancel: { padding: 10, borderRadius: 8, borderWidth: 1, borderColor: "#ccc" },
  cancelText: { fontSize: 14 },
  submit: { padding: 10, paddingHorizontal: 20, borderRadius: 8, backgroundColor: "#2563eb" },
  submitText: { color: "#fff", fontSize: 14, fontWeight: "600" },
});
