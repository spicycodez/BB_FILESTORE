/*CMD
command: fj_track
help: Internal — remember a sent interface message (menu / force join)
need_reply: false
CMD*/

/**
 * fj_track — internal Api on_result callback for interface messages sent
 * by /fj_render. Declared and referenced WITHOUT a slash — the exact
 * callback form used by the working force join in BB_TempMailBot.
 *
 * V2.3: no bb_options. Instead, /fj_render sets the user property
 * u_track_kind ("menu_text" | "menu_photo" | "fj_text" | "fj_photo")
 * right BEFORE sending, and this callback reads it. The on_result
 * callback keeps the sender's user context (TempMailBot-proven), so
 * User.* properties are reliable here.
 *
 * Writes the SAME tracked-message shape the rest of the bot expects:
 *   u_menu_msg / u_fj_msg = { chat_id, message_id, kind: "text"|"photo" }
 */

if (!user || !user.telegramid) { return; }
if (!options || !options.result) { return; }

var r = options.result;
if (typeof r !== "object" || !r.message_id) { return; }

var chatId = (r.chat && r.chat.id) ? r.chat.id : 0;
if (!chatId) { return; }

var kind = String(User.getProperty("u_track_kind") || "menu_text");

// "fj_text"/"fj_photo" track the Force Join interface; everything else
// tracks the self-updating main menu.
var name  = (kind.indexOf("fj") === 0) ? "u_fj_msg"  : "u_menu_msg";
var mkind = (kind.indexOf("_photo") !== -1) ? "photo" : "text";

Bot.setProp({
  name: name,
  value: {
    chat_id: chatId,
    message_id: r.message_id,
    kind: mkind
  },
  type: "json",
  user_telegramid: user.telegramid
});

// One-shot flag — clear it so a later untracked send cannot mis-file.
User.setProperty("u_track_kind", "", "string");

// V2.15: clear the skip-photo flag after a successful send (photo OR
// text). This means the NEXT render will try the photo again — if the
// URL was temporarily unavailable, it gets another chance. If the URL
// is permanently broken, fj_photo_fb will set the flag again and the
// text-only fallback kicks in.
try { User.setProperty("u_skip_photo", "", "string"); } catch (eSkip) {}
