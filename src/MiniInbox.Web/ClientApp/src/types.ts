export type MessageDirection = 'Inbound' | 'Outbound'

export interface MessageDto {
  id: string
  from: string
  body: string
  direction: MessageDirection
  sentAt: string          // ISO 8601: DateTimeOffset serializes with its offset
}

export interface InboxInitialState {
  contactName: string
  contactPhone: string
  messages: MessageDto[]
}
