// A const object instead of an enum: tsconfig.app.json sets erasableSyntaxOnly, which rejects
// enums (they emit runtime code). Same call sites: EventStatus.PENDING, and EventStatus as a type.
export const EventStatus = {
  PENDING: 'pending',
  PROCESSING: 'processing',
  SUCCESS: 'success',
  FAILED: 'failed',
} as const;

export type EventStatus = (typeof EventStatus)[keyof typeof EventStatus];

export type EventCallback<T = any> = (payload: T) => Promise<any> | any;

export interface Event<T = any> {
  id: string;
  name: string;
  payload: T;
  status: EventStatus;
  createdAt: Date;
  error?: Error;
}

export type BusListener = {
  onEventAdded?: (event: Event) => void;
  onEventProcessing?: (event: Event) => void;
  onEventSuccess?: (event: Event) => void;
  onEventFailed?: (event: Event, error: Error) => void;
};
