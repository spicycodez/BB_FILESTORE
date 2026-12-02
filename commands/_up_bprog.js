/*CMD
command: /up_bprog
help: Internal — remember the album progress message id for later editing
need_reply: false
CMD*/

/**
 * /up_bprog — Api on_result callback of the "Album received…" progress
 * note. Saves its message id into the pending record so /up_bfin can edit
 * that same message into the final link card (self-updating UX).
 */

if (!options || !options.bb_options || !options.result) { return; }
var bb = options.bb_options;
if (!bb.key) { return; }

var r = options.result;
var mid = (typeof r === "object" && r.message_id) ? r.message_id : 0;
if (!mid) { return; }

var p = Bot.getProp(bb.key, null);
if (!p) { return; }
p.prog = mid;
Bot.setProp(bb.key, p, "json");
