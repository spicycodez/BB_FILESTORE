/*CMD
command: /fj_check
help: Internal — fire async membership checks for all configured channels
need_reply: false
CMD*/

/**
 * /fj_check — internal. Two invocation styles:
 *   - SCHEDULED from /config (start flow): options { tid, chat_id, phase } —
 *     scheduled executions have NO user/chat context, so everything comes
 *     from options.
 *   - NESTED from /fj_verify (Verify button): options { phase } with the
 *     caller's user/chat context available.
 *
 * Fires one Api.getChatMember per configured channel. Results land in
 * /fj_checked (and errors are routed to the same command with ok:false).
 * Each result re-schedules /fj_render 2 seconds after the LAST callback,
 * so the render sees every slot. A 6-second backstop render covers the
 * case where a callback never arrives.
 *
 * IMPORTANT (Telegram rule): the bot must be an ADMINISTRATOR in every
 * force-join channel, otherwise getChatMember cannot inspect other users.
 */

var phase = (options && options.phase) ? String(options.phase) : "start";
var tid   = (options && options.tid)   ? options.tid   : (user ? user.telegramid : 0);
var chatId = (options && options.chat_id) ? options.chat_id
           : (chat ? chat.chatid : tid);

if (!tid || !chatId) { return; }

var channels = Bot.getProp("cfg_fj_channels", []);

// V2.2: a corrupted (non-array) value must never crash the check loop —
// treat it as "no channels configured" and show the welcome instead.
if (!Array.isArray(channels)) { channels = []; }

if (!channels.length) {
  // Nothing to check — go straight to the render (welcome path).
  Bot.clearRunAfter({ label: "fjr:" + tid });
  Bot.run({
    command: "/fj_render",
    run_after: 1,
    label: "fjr:" + tid,
    options: { tid: tid, chat_id: chatId, phase: phase }
  });
  return;
}

// Remember when this check round started (used by /fj_render to detect
// missing slots) and which phase it belongs to.
Bot.setProp({
  name: "fjt:" + tid,
  value: { t: Date.now(), phase: phase, chat_id: chatId },
  type: "json"
});

for (var i = 0; i < channels.length; i++) {
  var ch = channels[i] || {};
  // V2.2: never fire getChatMember for a malformed entry — chat_id
  // must exist or the Api proxy throws and kills the whole command.
  if (!ch.id) { continue; }
  Api.getChatMember({
    chat_id: ch.id,
    user_id: tid,
    on_result: "/fj_checked",
    on_error: "/fj_checked",
    bb_options: { i: i, tid: tid, chat_id: chatId, phase: phase, ok: true }
  });
}

// Backstop: if some callback never arrives, still render after 6 seconds.
// Every arriving callback re-clears and re-schedules this label, so the
// effective render happens 2s after the last callback.
Bot.clearRunAfter({ label: "fjr:" + tid });
Bot.run({
  command: "/fj_render",
  run_after: 6,
  label: "fjr:" + tid,
  options: { tid: tid, chat_id: chatId, phase: phase }
});
