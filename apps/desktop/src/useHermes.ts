import { useCallback, useEffect, useRef, useState } from "react";
import {
  HermesApp,
  type Assistant,
  type AssistantDraft,
  type AssistantPatch,
  type SessionSummary,
  type ConnectionState,
  type ModelOptions,
} from "@hermes-app/core";

/** React binding over the UI-agnostic HermesApp core. */
export function useHermes() {
  const appRef = useRef<HermesApp | null>(null);
  const [state, setState] = useState<ConnectionState>("idle");
  const [assistants, setAssistants] = useState<Assistant[]>([]);
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [error, setError] = useState<string | null>(null);

  if (appRef.current === null) {
    appRef.current = new HermesApp({ requestIdPrefix: "desktop" });
    appRef.current.connection.onState(setState);
  }

  const connect = useCallback(async (wsUrl: string, token: string) => {
    setError(null);
    try {
      await appRef.current!.connect({ wsUrl, token });
      const list = await appRef.current!.assistants.list();
      setAssistants(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, []);

  const refreshAssistants = useCallback(async () => {
    const list = await appRef.current!.assistants.list();
    setAssistants(list);
  }, []);

  const refreshSessions = useCallback(async (assistant?: string) => {
    const list = await appRef.current!.sessions.list(assistant, 30);
    setSessions(list);
  }, []);

  const createSession = useCallback(async (assistant?: string) => {
    return appRef.current!.sessions.create(assistant);
  }, []);

  const submit = useCallback(async (sessionId: string, text: string, assistant?: string) => {
    await appRef.current!.sessions.submit(sessionId, text, assistant);
  }, []);

  const createAssistant = useCallback(async (draft: AssistantDraft) => {
    const result = await appRef.current!.assistants.create(draft);
    await appRef.current!.assistants.list().then(setAssistants);
    return result;
  }, []);

  const listModelOptions = useCallback(async (): Promise<ModelOptions> => {
    return appRef.current!.models.options();
  }, []);

  const interruptSubagent = useCallback(async (sessionId: string, subagentId: string) => {
    return appRef.current!.subagents.interrupt(sessionId, subagentId);
  }, []);

  const assistantSoul = useCallback(async (name: string) => {
    return appRef.current!.assistants.soul(name);
  }, []);

  const updateAssistant = useCallback(async (name: string, patch: AssistantPatch) => {
    await appRef.current!.assistants.update(name, patch);
    setAssistants(await appRef.current!.assistants.list());
  }, []);

  const deleteAssistant = useCallback(async (name: string) => {
    await appRef.current!.assistants.delete(name);
    setAssistants(await appRef.current!.assistants.list());
  }, []);

  useEffect(() => {
    return () => appRef.current?.close();
  }, []);

  return {
    app: appRef.current,
    state,
    assistants,
    sessions,
    error,
    connect,
    refreshAssistants,
    refreshSessions,
    createSession,
    submit,
    createAssistant,
    listModelOptions,
    interruptSubagent,
    assistantSoul,
    updateAssistant,
    deleteAssistant,
  };
}
