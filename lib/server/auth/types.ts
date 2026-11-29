import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

export type Role = Database["public"]["Enums"]["user_role"];

/**
 * Normalized identity passed through API routes and RBAC policies.
 * Decoupled from Supabase's raw User type so the IdP can be swapped
 * (e.g. API Gateway JWT claims or Workforce OIDC) without touching domain code.
 */
export interface Actor {
  id: string;
  email: string;
  role: Role;
}

export interface AuthContext {
  actor: Actor;
  supabase: SupabaseClient<Database>;
}

/**
 * Provider-agnostic authentication boundary.
 * Implementations verify incoming credentials/tokens and resolve an Actor.
 */
export interface AuthVerifier {
  verify(): Promise<AuthContext | null>;
}

export class UnauthenticatedError extends Error {
  constructor(message = "Authentication required.") {
    super(message);
    this.name = "UnauthenticatedError";
  }
}
