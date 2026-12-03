/*CMD
command: /start
help: Single entry point — applies code config, Force Join gate + Main Welcome + file link delivery
need_reply: false
CMD*/

/**
 * /start — THE single entry command (PRD: no /start pvt, no /pvt, no
 * alternatives).
 *
 * V2.9 — routing moved HERE from /config. This fixes the bug where an
 * already-joined user clicking a unique link did NOT get the file, but
 * a not-joined user who joined + pressed Verify DID get it.
 *
 * Why it failed before: /config wrote the fs_deliv property AND called
 * /fj_check — both at sub-command depth 1 and 2 (chained from /start).
 * The working Verify flow, by contrast, starts at depth 0 (/fj_verify
 * is a callback → top-level) and calls /fj_check at depth 1. The extra
 * depth in the link-click path made the fs_deliv property write
 * unreliable for the already-joined case.
 *
 * Now /start writes fs_deliv at depth 0 (top-level) and calls /fj_check
 * at depth 1 — the SAME depth as the working Verify flow. Both paths
 * now use the same chain shape.
 *
 * Flow:
 *   1. Reset any pending mode (upload / broadcast …).
 *   2. Register the user in the "fs_users" list (broadcast audience).
 *   3. Capture + validate a deep-link payload.
 *   4. Bot.runCommand("/config") — applies cfg_* properties if changed.
 *      /config returns after applying (no routing — routing is here now).
 *   5. Route:
 *        - payload valid   -> write fs_deliv:<tid>, /fj_check(pendId)
 *        - no payload      -> clear fs_deliv:<tid>, /fj_check (no pendId)
 *      /fj_check -> getChatMember chain -> /fj_render delivers the file
 *      ONLY when every FJ channel is joined.
 */

if (!user || !chat || chat.chat_type !== "private") { return; }

// A fresh /start is a clean slate: leave upload / broadcast modes
// (PRD: every /start re-decides the interface).
Bot.setProp({
  name: "u_mode",
  value: { m: "none" },
  type: "json",
  user_telegramid: user.telegramid
});

// ------------------------------------------------------------------
// 1. User registration (fire-and-forget, never blocks /start)
// ------------------------------------------------------------------
try {
  var users = new List({ name: "fs_users" });
  if (!users.exist) { users.create(); }
  if (!users.haveUser({ id: user.id })) {
    users.addUser(user);
  }
} catch (eReg) {
  // Registration must never break the start flow.
}

// ------------------------------------------------------------------
// 2. Deep link payload — validated here
// ------------------------------------------------------------------
var payload = String(params || "").trim();

if (payload && !/^[A-Za-z0-9_-]{1,64}$/.test(payload)) {
  // Telegram start payloads allow letters, digits, _ and - (max 64).
  // Anything else cannot be a valid file ID -> treat as no payload.
  payload = "";
}

// ------------------------------------------------------------------
// 3. Apply code config (cfg_* properties) — /config only does the
//    apply block now and returns. Routing is handled below.
// ------------------------------------------------------------------
Bot.runCommand("/config", {
  tid: user.telegramid,
  chat_id: chat.chatid,
  payload: payload
});

// ------------------------------------------------------------------
// 4. Route — V2.9: this is now at depth 0 (top-level), matching the
//    working Verify flow's depth. fs_deliv is written HERE, not in
//    /config, so the property is committed at the top level before
//    /fj_check fires the async getChatMember.
// ------------------------------------------------------------------
var tid = user.telegramid;

if (payload && payload.toLowerCase() !== "pvt") {
  // Link click — store the file id and start the FJ check.
  // fs_deliv:<tid> is a bot-level plain-string property, written with
  // the EXACT Bot.setProp(name, value) pattern that already works for
  // cfg_owner_id / cfg_storage_channel. /fj_render reads it with plain
  // Bot.getProp(name) as a safety net if the in-flight pendId (carried
  // via Bot.runCommand options + bb_options) is missing.
  var fileId = payload.toUpperCase();
  try { Bot.setProp("fs_deliv:" + tid, fileId); } catch (eSetDeliv) {}

  // V2.11: send a visible confirmation that the link payload was
  // received. This is both UX feedback AND a diagnostic: if the user
  // sees this message, /start received the payload. If they DON'T see
  // it, the link didn't carry the payload (Telegram deep-link issue).
  Api.sendMessage({
    chat_id: chat.chatid,
    text: "🔗 <b>ᴏᴘᴇɴɪɴɢ ꜰɪʟᴇ " + fileId + "…</b>\nᴄʜᴇᴄᴋɪɴɢ ᴍᴇᴍʙᴇʀsʜɪᴘ…",
    parse_mode: "HTML",
    on_error: "/sys_ignore"
  });

  Bot.runCommand("/fj_check", { phase: "start", pendId: fileId });
} else {
  // Plain /start (no payload) — clear any stale fs_deliv from a previous
  // link click so a later all-joined /fj_render can't re-deliver an old
  // file. Also wipe the defunct u_pend_deliv (leftover from V2.5/V2.6).
  try { Bot.setProp("fs_deliv:" + tid, ""); } catch (eClrDeliv) {}
  try { User.setProperty("u_pend_deliv", "", "string"); } catch (eClrU) {}
  Bot.runCommand("/fj_check", { phase: "start" });
}
