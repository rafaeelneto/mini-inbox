import type { ChatMessageDto } from '@/services/chat';

type AuthEvents = {
  /**
   * The session ended. Each holder of user data clears its own.
   * 'expired' (a 401) also sends the user to sign-in and back; 'signed-out' is the user's own choice.
   */
  'auth:logout': { reason: 'signed-out' | 'expired' };
};

type ChatEvents = {
  /** Messages from other people that are new to this tab: a live push, or a catch-up after reconnecting. */
  'chat:incoming': { conversationId: number; messages: ChatMessageDto[] };
  /** This user left the conversation (in this tab or another one) and its events stopped. */
  'chat:removed': { conversationId: number };
};

export type AppEvents = AuthEvents & ChatEvents;
