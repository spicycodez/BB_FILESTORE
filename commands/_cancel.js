/*CMD
command: /cancel
help: Cancel any active flow (upload mode or pending broadcast)
need_reply: false
CMD*/

/**
 * /cancel — universal cancel. Bots.Business automatically cancels a
 * pending "Wait for answer" whenever the reply matches an existing
 * command — this command is that cancel path for the broadcast content
 * wait (owner) and for upload mode (users).
 *
 * Clears the flow mode and any saved broadcast source, so nothing can
 * be sent by accident afterwards.
 */

if (!user) { return; }

Bot.setProp({
  name: "u_mode",
  value: { m: "none" },
  type: "json",
  user_telegramid: user.telegramid
});

// Drop a saved broadcast source, if one was staged (owner flows).
Bot.setProp("bcast_src", null);

Bot.sendMessage("✅ ᴄᴀɴᴄᴇʟʟᴇᴅ. ꜱᴇɴᴅ /start ᴛᴏ ᴏᴘᴇɴ ᴛʜᴇ ᴍᴇɴᴜ.", { parse_mode: "HTML" });
