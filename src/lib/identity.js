// Name and picture for the signed-in player, from their Discord sign-in.
// The email-free Discord sign-in sends Discord's own fields (global_name, username, avatar hash),
// so this reads those as well as the usual ones.
const str = (v) => (typeof v === "string" && v.trim() ? v.trim() : null);

export function playerInfo(user, profile = {}) {
  const m = user?.user_metadata || {};
  const c = m.custom_claims || {};
  const pick = (...keys) => keys.map((k) => str(m[k]) || str(c[k])).find(Boolean) || null;
  const name = str(profile.displayName) || pick("global_name", "full_name", "name", "preferred_username", "username", "user_name", "nickname") || "you";
  let avatar = pick("avatar_url", "picture");
  if (!avatar) {
    // Discord sends the picture as a code; the link is built from the Discord user ID and that code
    const hash = pick("avatar"), id = pick("provider_id", "id", "sub");
    if (hash && id && /^\d+$/.test(id) && /^(a_)?[0-9a-f]{16,40}$/.test(hash)) avatar = `https://cdn.discordapp.com/avatars/${id}/${hash}.png?size=128`;
  }
  return { name, avatar: avatar && /^https:\/\//.test(avatar) ? avatar : null };
}
