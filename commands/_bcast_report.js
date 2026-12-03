/*CMD
command: /bcast_report
help: Internal — scheduled broadcast status report to the owner
need_reply: false
CMD*/

/**
 * /bcast_report — scheduled reporter for the broadcast task (no user/chat
 * context here — the owner chat id comes from cfg_owner_id).
 *
 * Reads the RunAllTask status. While the task is still running it
 * reschedules itself every 60 seconds (max ~20 minutes). On completion it
 * sends the PRD completion summary: delivered / failed / status.
 */

var OWNER = String(Bot.getProp("cfg_owner_id", "") || "");
if (!OWNER) { return; }

// Unicode small caps — the bot-wide text style (see docs/CONFIGURATION.md).
var SC_MAP = { a:"ᴀ",b:"ʙ",c:"ᴄ",d:"ᴅ",e:"ᴇ",f:"ꜰ",g:"ɢ",h:"ʜ",i:"ɪ",j:"ᴊ",
               k:"ᴋ",l:"ʟ",m:"ᴍ",n:"ɴ",o:"ᴏ",p:"ᴘ",q:"ǫ",r:"ʀ",s:"ꜱ",t:"ᴛ",
               u:"ᴜ",v:"ᴠ",w:"ᴡ",x:"x",y:"ʏ",z:"ᴢ" };

function SC(s) {
  var txt = String(s == null ? "" : s);
  var out = "";
  for (var i = 0; i < txt.length; i++) {
    var lo = txt.charAt(i).toLowerCase();
    out += SC_MAP[lo] || txt.charAt(i);
  }
  return out;
}

var bt = Bot.getProp("bcast_task", null);
if (!bt || !bt.id) { return; }

var status = "unknown";
try {
  var task = new RunAllTask({ id: bt.id });
  status = task.status || "unknown";
} catch (eTask) { }

var done = (status === "finished" || status === "terminated");
bt.tries = (bt.tries || 0) + 1;

if (!done && bt.tries < 20) {
  Bot.setProp("bcast_task", bt, "json");
  Bot.clearRunAfter({ label: "brep" });
  Bot.run({
    command: "/bcast_report",
    run_after: 60,
    label: "brep"
  });
  return;
}

var ok  = Bot.getProp("bstat_ok", { n: 0 }).n || 0;
var err = Bot.getProp("bstat_err", { n: 0 }).n || 0;

Api.sendMessage({
  chat_id: OWNER,
  text: "📡 <b>ʙʀᴏᴀᴅᴄᴀꜱᴛ ᴄᴏᴍᴘʟᴇᴛᴇᴅ</b>\n\n" +
        "✅ ᴅᴇʟɪᴠᴇʀᴇᴅ: <b>~" + ok + "</b>\n" +
        "❌ ꜰᴀɪʟᴇᴅ: <b>~" + err + "</b>\n" +
        "📊 ᴛᴀꜱᴋ ꜱᴛᴀᴛᴜꜱ: <b>" + SC(status) + "</b>\n\n" +
        "<i>ᴄᴏᴜɴᴛᴇʀꜱ ᴀʀᴇ ᴀᴘᴘʀᴏxɪᴍᴀᴛᴇ — ᴛʜᴇ ʙʀᴏᴀᴅᴄᴀꜱᴛꜱ ꜱᴄʀᴇᴇɴ ꜱʜᴏᴡꜱ ᴛʜᴇ " +
        "ᴇxᴀᴄᴛ ᴘʀᴏᴄᴇꜱꜱᴇᴅ/ᴅᴇʟɪᴠᴇʀᴇᴅ ɴᴜᴍʙᴇʀꜱ ᴀɴᴅ ᴀɴʏ ᴇxᴄʟᴜᴅᴇᴅ ᴄʜᴀᴛꜱ.</i>",
  parse_mode: "HTML",
  on_error: "/sys_ignore"
});

Bot.setProp("bcast_task", null);
