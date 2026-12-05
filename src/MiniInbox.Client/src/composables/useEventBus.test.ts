import { afterEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { getEventBus } from '@/core/EventBus'
import { useEventBus } from './useEventBus'

describe('useEventBus', () => {
  afterEach(() => getEventBus().clear())

  it('returns the one app-wide bus', () => {
    expect(useEventBus()).toBe(getEventBus())
  })

  it('stops a listener only when the caller unsubscribes', () => {
    const listener = vi.fn()
    const scope = effectScope()
    const unsubscribe = scope.run(() => useEventBus().on('chat:removed', listener))!

    scope.stop()                                            // not tied to the scope: still listening
    getEventBus().emit('chat:removed', { conversationId: 1 })
    unsubscribe()                                           // the caller's job
    getEventBus().emit('chat:removed', { conversationId: 2 })

    expect(listener).toHaveBeenCalledOnce()
    expect(listener).toHaveBeenCalledWith({ conversationId: 1 })
  })
})
