/*CMD
command: /bcast_item
help: Internal — Bot.runAll recipient: copy the broadcast content to one chat
need_reply: false
CMD*/

/**
 * /bcast_item — recipient command of the Bot.runAll broadcast task.
 * Context: `chat` is the recipient chat, options.task marks the task,
 * options carries { src_chat_id, src_msg_id, markup }.
 *
 * RESTRICTION (platform): inside runAll the command must not use
 * Bot.run / Bot.runCommand / HTTP. Api.copyMessage is allowed and keeps
 * the original media + caption + buttons without a forward label.
 */

if (!options || !options.task) { return; }
if (!options.src_chat_id || !options.src_msg_id) { return; }
if (!chat || !chat.chatid) { return; }

var params = {
  chat_id: chat.chatid,
  from_chat_id: options.src_chat_id,
  message_id: options.src_msg_id,
  on_result: "/bstat",
  on_error: "/bstat"
};

if (options.markup) {
  params.reply_markup = options.markup;
}

Api.copyMessage(params);
