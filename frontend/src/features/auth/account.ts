import { AuthClient, type User } from "@supabase/auth-js";
import { useSyncExternalStore } from "react";

const authUrl = import.meta.env.VITE_AUTH_URL?.trim().replace(/\/+$/, "");
const publishableKey = import.meta.env.VITE_AUTH_PUBLIC_KEY?.trim();
const appApi = import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, "");
const headers = publishableKey ? { apikey: publishableKey } : undefined;
export const auth = authUrl ? new AuthClient({
  url: authUrl,
  headers,
  storageKey: "luyen-tranh.auth.session",
  detectSessionInUrl: false,
}) : null;

export async function resetPassword(email: string, token: string, password: string) {
  if (!authUrl) throw new Error("Auth is unavailable");
  // Keep the recovery session out of the practice session store.
  const recovery = new AuthClient({
    url: authUrl,
    headers,
    storageKey: "luyen-tranh.auth.recovery",
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  });
  const verification = await recovery.verifyOtp({ email, token, type: "recovery" });
  if (verification.error) throw verification.error;
  try {
    const { error } = await recovery.updateUser({ password });
    if (error) throw error;
  } finally {
    await recovery.signOut({ scope: "local" }).catch(() => undefined);
  }
}

let account: { loading: boolean; user: User | null } = { loading: auth !== null, user: null };
const listeners = new Set<() => void>();
let revision = 0;

function publish(user: User | null) {
  account = { loading: false, user };
  listeners.forEach((refresh) => refresh());
}

if (auth) {
  const client = auth;
  client.onAuthStateChange((_event, session) => {
    const current = ++revision;
    if (!session) { publish(null); return; }
    // Run outside the SDK's session lock.
    setTimeout(async () => {
      try {
        const { data, error } = await client.getUser(session.access_token);
        if (current === revision) {
          publish(error ? null : data.user);
          if (!error && data.user && appApi) void fetch(`${appApi}/api/catalog/account`, {
            method: "PUT", headers: { Authorization: `Bearer ${session.access_token}` },
            signal: AbortSignal.timeout(5000),
          }).catch(() => {});
        }
      } catch {
        if (current === revision) publish(null);
      }
    }, 0);
  });
}

function subscribe(refresh: () => void) {
  listeners.add(refresh);
  return () => { listeners.delete(refresh); };
}

export function useAccount() {
  return useSyncExternalStore(subscribe, () => account);
}
