import { createClient } from "@/lib/supabase/server";
import type { AuthContext, AuthVerifier } from "./types";

/**
 * Supabase implementation of AuthVerifier.
 *
 * Uses `supabase.auth.getUser()` rather than `getSession()` so the JWT is
 * verified against the Auth server on every server-side request (preventing
 * forged or revoked cookie sessions).
 */
export class SupabaseAuthVerifier implements AuthVerifier {
  async verify(): Promise<AuthContext | null> {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return null;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id, email, role")
      .eq("id", user.id)
      .single();

    if (profileError || !profile) {
      return null;
    }

    return {
      actor: {
        id: profile.id,
        email: profile.email,
        role: profile.role,
      },
      supabase,
    };
  }
}
