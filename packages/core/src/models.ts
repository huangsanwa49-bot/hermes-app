/**
 * Models API — provider + model picker data for the assistant form.
 * `model.options` returns every provider the profile knows, with its model slugs.
 */

import type { GatewayConnection } from "./connection.ts";

export interface ModelProviderOption {
  slug: string;
  name: string;
  models: string[];
  authenticated: boolean | null;
}

export interface ModelOptions {
  providers: ModelProviderOption[];
  currentModel: string | null;
  currentProvider: string | null;
}

export class ModelsApi {
  private readonly conn: GatewayConnection;

  constructor(conn: GatewayConnection) {
    this.conn = conn;
  }

  /** All providers + their models, plus the profile's current selection. */
  async options(profile?: string): Promise<ModelOptions> {
    const res = await this.conn.request<{
      providers?: Array<{
        slug: string;
        name: string;
        models?: string[];
        authenticated?: boolean | null;
      }>;
      model?: string | null;
      provider?: string | null;
    }>("model.options", { profile: profile ?? null });
    return {
      providers: (res.providers ?? []).map((p) => ({
        slug: p.slug,
        name: p.name,
        models: p.models ?? [],
        authenticated: p.authenticated ?? null,
      })),
      currentModel: res.model ?? null,
      currentProvider: res.provider ?? null,
    };
  }
}
