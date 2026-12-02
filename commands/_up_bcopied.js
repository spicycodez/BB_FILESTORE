/*CMD
command: /up_bcopied
help: Internal — one album item copied: append (ordered) and re-arm finalizer
need_reply: false
CMD*/

/**
 * /up_bcopied — Api on_result/on_error callback for each album item copy.
 * options.bb_options: { key, s (source message id), ok }
 * options.result: storage message id (only when ok).
 *
 * Appends {s, c} to the pending record and re-arms the labelled 3-second
 * finalizer /up_bfin. Re-arming via clearRunAfter + run ensures the batch
 * finalizes 3 seconds after the LAST item, never mid-album.
 */

if (!options || !options.bb_options) { return; }
var bb = options.bb_options;
if (!bb.key) { return; }

var p = Bot.getProp(bb.key, null);
if (!p) { return; } // batch already finalized or cleared

if (bb.ok !== false) {
  var mid = 0;
  if (typeof options.result === "number") {
    mid = options.result;
  } else if (options.result && typeof options.result.message_id === "number") {
    mid = options.result.message_id;
  }
  if (mid) {
    p.msgs.push({ s: bb.s || 0, c: mid });
  }
}

p.updated = Date.now();
Bot.setProp(bb.key, p, "json");

Bot.clearRunAfter({ label: "bfin:" + bb.key });
Bot.run({
  command: "/up_bfin",
  run_after: 3,
  label: "bfin:" + bb.key,
  options: { key: bb.key }
});
