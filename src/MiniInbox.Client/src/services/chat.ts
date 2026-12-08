import type { components } from '@/api/schema';
import { http } from '@/api/client';

type Schemas = components['schemas'];
export type ConversationDto = Schemas['ConversationDto'];
export type ChatMessageDto = Schemas['ChatMessageDto'];
export type SendChatMessageRequest = Schemas['SendChatMessageRequest'];
export type PresenceUserDto = Schemas['PresenceUserDto'];
export type PresenceChangedDto = Schemas['PresenceChangedDto'];
export type TypingDto = Schemas['TypingDto'];

export const MAX_PAGE_SIZE = 200;

export function ChatService() {
  return {
    async listConversations() {
      return (await http.get<ConversationDto[]>('/conversations')).data;
    },
    async createConversation(name: string) {
      return (await http.post<ConversationDto>('/conversations', { name })).data;
    },
    async join(id: number) {
      return (await http.post<ConversationDto>(`/conversations/${id}/join`)).data;
    },
    async leave(id: number) {
      await http.post(`/conversations/${id}/leave`);
    },
    async getMessages(id: number, params: { afterId?: number; limit?: number } = {}) {
      return (await http.get<ChatMessageDto[]>(`/conversations/${id}/messages`, { params })).data;
    },
    async send(id: number, payload: SendChatMessageRequest) {
      return (await http.post<ChatMessageDto>(`/conversations/${id}/messages`, payload)).data;
    },
  };
}
