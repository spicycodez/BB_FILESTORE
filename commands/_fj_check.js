/*CMD
command: /fj_check
help: Internal — start a sequential membership check of all Force Join channels
need_reply: false
CMD*/

/**
 * /fj_check — internal. ALWAYS invoked with full user context via
 * Bot.runCommand (never scheduled):
 *   - from /config (plain /start or gated deep-link):  { phase: "start" }
 *   - from /fj_verify (Verify button press):           { phase: "verify" }
 *
 * V2.3 — COMPLETE REWRITE following the proven force-join pattern of
 * BB_TempMailBot (https://github.com/spicycodez/BB_TempMailBot):
 *   - checks run ONE AT A TIME, chained through on_result callbacks,
 *     each callback firing the next getChatMember — no parallel calls,
 *     no Bot.run scheduling, no labels, no clearRunAfter, no bb_options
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
// ------------------------------------------------------------------
if (!channels.length) {
  Bot.runCommand("/fj_render", { phase: phase });
  return;
}

// ------------------------------------------------------------------
// Reset this user's check state, then fire the FIRST membership check.
// Subsequent checks are chained by the "fj_checked" callback command.
// u_fj_res records one digit per channel:
//   "1" = joined   "0" = not joined   "2" = check error (shown with ⚠️)
// ------------------------------------------------------------------
User.setProperty("u_fj_phase", phase, "string");
User.setProperty("u_fj_idx", "0", "string");
User.setProperty("u_fj_res", "", "string");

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
  Bot.runCommand("/fj_render", { phase: phase });
  return;
}

User.setProperty("u_fj_idx", String(first), "string");

// TempMailBot-proven call shape: chat_id + user_id + on_result, nothing else.
Api.getChatMember({
  chat_id: channels[first].id,
  user_id: tid,
  on_result: "fj_checked",
  on_error: "fj_checked"
});
