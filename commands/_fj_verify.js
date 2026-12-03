/*CMD
command: /fj_verify
help: Verify button — fresh re-check of all configured channels
need_reply: false
CMD*/

/**
 * /fj_verify — inline button callback.
 *
 * V2.8: when the Force Join screen was shown because the user clicked a
 * unique link, the Verify button carries the file id in callback_data:
 *   callback_data: "/fj_verify ABC123"
 * BB parses callback_data as command + params, so /fj_verify receives
 * "ABC123" in `params` (confirmed by BB inline-interaction docs:
 * "Bots.Business uses the callback data as command text, so /section
 * help selects /section with params equal to help").
 *
 * The pendId is forwarded to /fj_check -> fj_checked -> /fj_render, so
 * after a successful verification the file is delivered automatically.
 * Fallback: if params is empty (plain /start Verify button, no link),
 * read fs_deliv:<tid> as a safety net.
 *
 * PRD behaviour:
 *  - NEVER grants access by itself: it always starts a fresh membership
 *    check of ALL configured channels (/fj_check, phase "verify").
 *  - After the check, /fj_render:
 *      * removes joined channels from the Force Join interface and shows
 *        only the remaining ones, or
 *      * if everything is joined: sends a separate verification success
 *        message, opens the Main Welcome, AND delivers the pending file.
 */

if (!user || !chat || chat.chat_type !== "private") { return; }

// Acknowledge the click so Telegram stops the loading spinner.
if (request && request.id) {
  Api.answerCallbackQuery({ callback_query_id: request.id });
}

// V2.10: read the pending file id. Priority:
//   1. params (callback_data: "/fj_verify ABC123" -> params = "ABC123")
//   2. User.getProperty("u_fj_pend") — same pattern as u_fj_phase
//   3. Bot.getProp("fs_deliv:<tid>") — bot-level safety net
var pendId = "";
try {
  var p = String(params || "").trim();
  if (p && /^[A-Za-z0-9_-]{1,64}$/.test(p)) { pendId = p.toUpperCase(); }
} catch (eParams) { pendId = ""; }
if (!pendId) {
  try {
    var up = String(User.getProperty("u_fj_pend") || "").trim();
    if (up && /^[A-Za-z0-9_-]{1,64}$/.test(up)) { pendId = up.toUpperCase(); }
  } catch (eUp) { pendId = ""; }
}
if (!pendId) {
  try {
    var mp = Bot.getProp("fs_deliv:" + user.telegramid, "");
    if (mp) {
      var mps = String(mp).trim();
      if (mps && /^[A-Za-z0-9_-]{1,64}$/.test(mps)) { pendId = mps.toUpperCase(); }
    }
  } catch (eMp) { pendId = ""; }
}

Bot.runCommand("/fj_check", { phase: "verify", pendId: pendId });
