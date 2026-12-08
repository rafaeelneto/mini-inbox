import { getEventBus, type EventBus } from '@/core/EventBus';

/**
 * The app's EventBus. `on` and `once` return an unsubscribe function, and the caller is
 * responsible for calling it when it stops listening (e.g. in onUnmounted). Nothing is removed
 * automatically. Pinia stores keep their listeners for the app's lifetime, so they don't.
 */
export function useEventBus(): EventBus {
  return getEventBus();
}
