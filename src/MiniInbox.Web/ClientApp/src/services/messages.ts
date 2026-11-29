import type { components } from "../api/schema";
import { http } from "../api/client";

export type MessageDto = components["schemas"]["MessageDto"];
export type SendMessageRequest = components["schemas"]["SendMessageRequest"];

export function MessagesService() {
  async function getList(signal?: AbortSignal) {
    const { data } = await http.get<MessageDto[]>("/messages", { signal });
    return data;
  }
  async function getById(id: string) {
    const { data } = await http.get<MessageDto>(
      `/messages/${encodeURIComponent(id)}`,
    );
    return data;
  }
  async function postSend(payload: SendMessageRequest) {
    const { data } = await http.post<MessageDto>("/messages", payload);
    return data;
  }

  return {
    getList,
    getById,
    postSend,
  };
}
