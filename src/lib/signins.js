// Which sign-in methods (Discord, Google) an account has, which one was used this time,
// and whether that one was just connected to an existing account (same email = same account).
const NAMES = { discord: "Discord", google: "Google" };
export const providerName = (p) => NAMES[p] || (p ? p[0].toUpperCase() + p.slice(1) : "");
const t = (x) => Date.parse(x || 0) || 0;
const KEY = "amt-signin-with";
// the sign-in page notes which button was pressed, so we know which method this device used
export function rememberSignIn(provider) { try { localStorage.setItem(KEY, provider); } catch { /* storage off */ } }
function remembered() { try { return localStorage.getItem(KEY); } catch { return null; } }

export function signInInfo(user) {
  const ids = (user?.identities || []).filter((i) => i.provider && i.provider !== "email");
  if (!ids.length) return null;
  const used = remembered();
  const current = ids.find((i) => i.provider === used) || [...ids].sort((a, b) => t(b.last_sign_in_at) - t(a.last_sign_in_at))[0];
  const first = Math.min(...ids.map((i) => t(i.created_at)));
  return {
    current: current.provider,
    others: ids.filter((i) => i !== current).map((i) => i.provider),
    // connected in the last 15 minutes, to an account that already existed before it
    justLinked: ids.length > 1 && Date.now() - t(current.created_at) < 15 * 60e3 && t(current.created_at) - first > 60e3,
    key: current.identity_id || current.id || current.provider,
  };
}
