/*CMD
command: /start
help: Single entry point — applies code config, Force Join gate + Main Welcome + file link delivery
need_reply: false
CMD*/

/**
 * /start — THE single entry command (PRD: no /start pvt, no /pvt, no
 * alternatives). This stub does the context work, then hands over to
 * /config — the single place where ALL configuration lives (see the
 * CONFIG block in commands/_config.js).
 *
 * Flow:
 *   1. Reset any pending mode (upload / broadcast …).
 *   2. Register the user in the "fs_users" list (broadcast audience).
 *   3. Capture a deep-link payload (https://t.me/Bot?start=UNIQUE_ID).
 *   4. Bot.runCommand("/config") — /config applies the code
 *      configuration when it changed, then schedules the interface
 *      decision:
 *        - payload + no gate      -> /get_files delivers the file(s)
 *        - payload + gate         -> pending delivery + Force Join check
 *        - no payload             -> fresh membership check:
 *              channels not configured / all joined -> Main Welcome
 *              some channels not joined            -> Force Join screen
 *
 * Why the handover? Bot.runCommand chains a new command execution —
 * by the time /config routes anything, every cfg_* property written
 * from the code configuration is guaranteed to be applied. This keeps
 * the very first /start after a Git Import correct with zero setup.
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
// 2. Deep link payload — validated here, routed in /config
// ------------------------------------------------------------------
var payload = String(params || "").trim();

if (payload && !/^[A-Za-z0-9_-]{1,64}$/.test(payload)) {
  // Telegram start payloads allow letters, digits, _ and - (max 64).
  // Anything else cannot be a valid file ID -> treat as no payload.
  payload = "";
}

// ------------------------------------------------------------------
// 3. Hand over to the config engine (applies code config + routes)
// ------------------------------------------------------------------
Bot.runCommand("/config", {
  tid: user.telegramid,
  chat_id: chat.chatid,
  payload: payload
});
