/*CMD
command: /fj_check
help: Internal — start a sequential membership check of all Force Join channels
need_reply: false
CMD*/

/**
 * /fj_check — internal. ALWAYS invoked with full user context via
 * Bot.runCommand (never scheduled):
 *   - from /config (plain /start or gated deep-link):  { phase: "start", pendId? }
 *   - from /fj_verify (Verify button press):           { phase: "verify", pendId? }
 *
 * V2.8: pendId (the file id awaiting delivery, if the user clicked a
 * unique link) is forwarded to /fj_render via TWO paths:
 *   - directly through Bot.runCommand options (sync hops)
 *   - via bb_options on Api.getChatMember (async hop to fj_checked),
 *     which BB forwards to the on_result callback (confirmed by the
 *     MembershipChecker library docs)
 * AND mirrored in the bot-level property fs_deliv:<tid> as a safety net
 * (fj_checked / /fj_render fall back to reading it if the in-flight
 * pendId is missing).
 *
 * V2.3 — COMPLETE REWRITE following the proven force-join pattern of
 * BB_TempMailBot (https://github.com/spicycodez/BB_TempMailBot):
 *   - checks run ONE AT A TIME, chained through on_result callbacks,
 *     each callback firing the next getChatMember — no parallel calls,
 *     no Bot.run scheduling, no labels, no clearRunAfter
 *   - the on_result target is a NO-SLASH command name ("fj_checked"),
 *     exactly like TempMailBot's  on_result: "check"
 *   - progress lives in simple STRING user properties
 *     (u_fj_phase / u_fj_idx / u_fj_res) via User.setProperty — the
 *     exact write form TempMailBot uses in production
 *
 * IMPORTANT (Telegram rule): the bot must be able to see every force-join
 * channel (for channels: the bot must be an ADMINISTRATOR), otherwise
 * getChatMember cannot inspect other users and that channel shows a ⚠️
 * mark on the Force Join screen.
 */

// This command needs the user context it is chained with. If it is ever
// reached without one there is nothing it can safely do — return quietly.
if (!user || !user.telegramid) { return; }

var tid = user.telegramid;
var phase = (options && options.phase) ? String(options.phase) : "start";
// V2.8: pending file id (from /config on a link click, or from /fj_verify
// when the Verify button carried it in callback_data). Empty for plain /start.
var pendId = "";
if (options && options.pendId) {
  var p = String(options.pendId).trim();
  if (p && /^[A-Za-z0-9_-]{1,64}$/.test(p)) { pendId = p.toUpperCase(); }
}

// V2.4: guarded read — an unreadable/poisoned cfg_fj_channels record
// (possible leftover from the pre-V2.2 untyped writes) degrades to
// "no gate" instead of crashing the whole /start flow.
var channels = [];
try {
  var rawChannels = Bot.getProp("cfg_fj_channels", []);
  if (Array.isArray(rawChannels)) { channels = rawChannels; }
} catch (eChans) { channels = []; } // unreadable record = no gate

// ------------------------------------------------------------------
// No channels configured — go straight to the render (welcome path).
// V2.8: forward pendId so /fj_render can still deliver the file.
// ------------------------------------------------------------------
if (!channels.length) {
  Bot.runCommand("/fj_render", { phase: phase, pendId: pendId });
  return;
}

// ------------------------------------------------------------------
// Reset this user's check state, then fire the FIRST membership check.
// Subsequent checks are chained by the "fj_checked" callback command.
// u_fj_res records one digit per channel:
//   "1" = joined   "0" = not joined   "2" = check error (shown with ⚠️)
//
// V2.10: u_fj_pend stores the pending file id using the EXACT same
// User.setProperty pattern as u_fj_phase / u_fj_idx / u_fj_res — which
// are PROVEN to survive the getChatMember callback chain (FJ works).
// Previous versions tried fs_deliv (bot-level) and bb_options, but
// those didn't reliably reach /fj_render for the already-joined case.
// u_fj_pend uses the same mechanism as u_fj_phase: written here in
// /fj_check, read back in fj_checked and /fj_render via User.getProperty.
// ------------------------------------------------------------------
User.setProperty("u_fj_phase", phase, "string");
User.setProperty("u_fj_idx", "0", "string");
User.setProperty("u_fj_res", "", "string");
User.setProperty("u_fj_pend", pendId, "string");

var first = 0;
// Skip malformed leading entries (defensive — /config already sanitizes).
while (first < channels.length && !(channels[first] && channels[first].id)) {
  var pad = String(User.getProperty("u_fj_res") || "");
  pad = (pad === "" ? [] : pad.split(","));
  pad[first] = "2";
  User.setProperty("u_fj_res", pad.join(","), "string");
  first++;
}

if (first >= channels.length) {
  // Every entry malformed — nothing checkable, render (all unjoined).
  Bot.runCommand("/fj_render", { phase: phase, pendId: pendId });
  return;
}

User.setProperty("u_fj_idx", String(first), "string");

// V2.9: re-write fs_deliv at depth 1 (right before the async
// getChatMember) as a belt-and-suspenders freshness guarantee. /start
// already wrote it at depth 0, but re-writing here ensures the
// property is committed as close to the async break as possible.
if (pendId) {
  try { Bot.setProp("fs_deliv:" + tid, pendId); } catch (eRewrite) {}
}

// TempMailBot-proven call shape + V2.8 bb_options forwarding the pendId
// through the async getChatMember hop. fj_checked reads it from
// options.bb_options.pendId (and falls back to fs_deliv:<tid>).
Api.getChatMember({
  chat_id: channels[first].id,
  user_id: tid,
  on_result: "fj_checked",
  on_error: "fj_checked",
  bb_options: { pendId: pendId }
});
