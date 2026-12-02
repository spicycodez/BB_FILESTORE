/*CMD
command: /sys_track
help: Internal — remember a sent interface message (menu / force join / panel)
need_reply: false
CMD*/

/**
 * /sys_track — Api on_result callback for interface messages.
 * options.result: the sent message (has message_id + chat.id)
 * options.bb_options: { kind: "menu" | "fj" | "admin",  mkind: "photo"|"text",  tid }
 *
 * "kind"  selects WHICH tracked property to write (u_menu_msg / u_fj_msg /
 *         u_admin_msg). "mkind" records whether the message is a photo
 *         (edit caption later) or a text message (edit text later).
 */

if (!options || !options.result || !options.bb_options) { return; }
var bb = options.bb_options;
var r  = options.result;

var mid = (typeof r === "object" && r.message_id) ? r.message_id : 0;
if (!mid) { return; }

var chatId = (r.chat && r.chat.id) ? r.chat.id : bb.chat_id;

var name = "u_menu_msg";
if (bb.kind === "fj")    { name = "u_fj_msg"; }
if (bb.kind === "admin") { name = "u_admin_msg"; }

Bot.setProp({
  name: name,
  value: {
    chat_id: chatId,
    message_id: mid,
    kind: bb.mkind === "photo" ? "photo" : "text"
  },
  type: "json",
  user_telegramid: bb.tid
});
