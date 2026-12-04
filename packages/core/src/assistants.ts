/**
 * Assistants API — the "easy assistant creation + management" half of the app.
 * An assistant is a Hermes profile; every call here maps onto a `profiles.*`
 * gateway RPC, so the backend needs zero changes.
 */

import type { GatewayConnection } from "./connection.ts";
import type { Assistant, AssistantDraft, AssistantPatch } from "./types.ts";

interface ProfileRowLike {
  name: string;
  display_name?: string;
  description?: string;
  model?: string | null;
  provider?: string | null;
  is_default?: boolean;
  skill_count?: number;
  has_avatar?: boolean;
  last_session?: { id: string } | null;
}

export class AssistantsApi {
  private readonly conn: GatewayConnection;

  constructor(conn: GatewayConnection) {
    this.conn = conn;
  }

  /** List all assistants (= Hermes profiles). */
  async list(): Promise<Assistant[]> {
    const res = await this.conn.request<{ profiles?: ProfileRowLike[] }>("profiles.list", {});
    return (res.profiles ?? []).map((p) => ({
      name: p.name,
      displayName: p.display_name ?? p.name,
      description: p.description ?? "",
      soul: "",
      model: p.model ?? null,
      provider: p.provider ?? null,
      isDefault: p.is_default ?? false,
      skillCount: p.skill_count ?? 0,
      hasAvatar: p.has_avatar ?? false,
      lastSessionId: p.last_session?.id,
    }));
  }

  /** Read one assistant's SOUL (system prompt). */
  async soul(name: string): Promise<string> {
    const res = await this.conn.request<{ soul?: string }>("profiles.describe", { name });
    return res.soul ?? "";
  }

  /** Create a new assistant. Returns the canonical name + receipt. */
  async create(draft: AssistantDraft): Promise<{ name: string; path: string; modelSet: boolean; warnings: string[] }> {
    const res = await this.conn.request<{
      name: string;
      path: string;
      model_set?: boolean;
      warnings?: string[];
    }>("profiles.create", {
      name: draft.name,
      description: draft.description ?? null,
      soul: draft.soul ?? null,
      model: draft.model ?? null,
      provider: draft.provider ?? null,
      clone_from: draft.cloneFrom ?? null,
      clone_config: draft.cloneConfig ?? null,
      report: true,
    });
    return { name: res.name, path: res.path, modelSet: res.model_set ?? false, warnings: res.warnings ?? [] };
  }

  /** Edit an assistant's description / SOUL / model / provider. */
  async update(name: string, patch: AssistantPatch): Promise<void> {
    await this.conn.request("profiles.configure", {
      name,
      description: patch.description ?? null,
      soul: patch.soul ?? null,
      model: patch.model ?? null,
      provider: patch.provider ?? null,
    });
  }

  /**
   * Delete an assistant. There is no `profiles.delete` RPC — deletion is the
   * HTTP `DELETE /api/profiles/{name}` endpoint, authenticated with the same
   * token the gateway connection used (loopback session token or gated access
   * token). Base URL is derived from the gateway ws URL.
   */
  async delete(name: string): Promise<void> {
    const cfg = this.conn.activeConfig;
    if (!cfg) throw new Error("not connected");
    const base = cfg.wsUrl.replace(/^ws/, "http").replace(/\/api\/ws$/, "");
    const resp = await fetch(`${base}/api/profiles/${encodeURIComponent(name)}`, {
      method: "DELETE",
      headers: {
        "X-Hermes-Session-Token": cfg.token,
        "Authorization": `Bearer ${cfg.token}`,
      },
    });
    if (!resp.ok) throw new Error(`delete profile failed: ${resp.status} ${await resp.text()}`);
  }
}
