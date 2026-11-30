import type { MessageDto } from "./services/messages"

export type { MessageDto }
export type MessageDirection = MessageDto['direction']

export interface InboxInitialState {
  contactName: string
  contactPhone: string
  messages: MessageDto[]
}

export interface InboxInitialState {
  contactName: string
  contactPhone: string
  messages: MessageDto[]
}
