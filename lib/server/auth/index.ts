import { SupabaseAuthVerifier } from "./supabase-verifier";
import { UnauthenticatedError, type AuthContext, type AuthVerifier } from "./types";

/**
 * Active authentication verifier.
 *
 * To migrate to an external IdP (e.g., Auth0, Cognito, Workforce Entra ID)
 * or an API Gateway that forwards verified identity headers, swap or compose
 * the verifier here without modifying route handlers or policies.
 */
const defaultVerifier: AuthVerifier = new SupabaseAuthVerifier();

export async function getAuthContext(
  verifier: AuthVerifier = defaultVerifier,
): Promise<AuthContext | null> {
  return verifier.verify();
}

export async function requireAuth(
  verifier: AuthVerifier = defaultVerifier,
): Promise<AuthContext> {
  const context = await verifier.verify();
  if (!context) {
    throw new UnauthenticatedError();
  }
  return context;
}

export { UnauthenticatedError };
export type { Actor, AuthContext, AuthVerifier, Role } from "./types";
