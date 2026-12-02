/*CMD
command: /fj_fallback
help: Internal — FJ message edit failed, re-send a fresh Force Join message
need_reply: false
CMD*/

/**
 * /fj_fallback — on_error handler for Force Join message edits.
 * The old message was deleted or is not editable anymore, so send a
 * brand new Force Join interface instead.
 */

if (!options || !options.bb_options) { return; }
var bb = options.bb_options;

Bot.run({
  command: "/fj_render",
  run_after: 1,
  label: "fjfb:" + (bb.tid || "x"),
  options: {
    tid: bb.tid,
    chat_id: bb.chat_id,
    phase: "new"
  }
});
