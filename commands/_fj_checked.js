/*CMD
command: /fj_checked
help: Internal — receives one getChatMember result and schedules the render
need_reply: false
CMD*/

/**
 * /fj_checked — internal Api callback for getChatMember results.
 *
 * options.result      : Telegram member object { status, is_member, ... }
 * options.bb_options  : { i, tid, phase, ok }  (ok=false when on_error fired)
 *
 * Stores the membership slot "fjs:<tid>:<i>" and schedules /fj_render
 * 2 seconds after the last arriving callback.
 */

if (!options || !options.bb_options) { return; }
var bb    = options.bb_options;
var tid   = bb.tid;
var idx   = bb.i;
var phase = bb.phase || "start";

var slot = { s: "error", im: false };
if (bb.ok !== false && options.result) {
  var r = options.result;
  slot = { s: String(r.status || "left"), im: r.is_member === true };
}

Bot.setProp({
  name: "fjs:" + tid + ":" + idx,
  value: slot,
  type: "json"
});

Bot.clearRunAfter({ label: "fjr:" + tid });
Bot.run({
  command: "/fj_render",
  run_after: 2,
  label: "fjr:" + tid,
  options: { tid: tid, chat_id: bb.chat_id, phase: phase }
});
