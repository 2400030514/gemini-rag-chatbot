import { sendChatMessage } from "../services/chat.service.js";

export async function postChatMessage(request, response) {
  const result = await sendChatMessage(request.chatInput);
  response.json(result);
}
