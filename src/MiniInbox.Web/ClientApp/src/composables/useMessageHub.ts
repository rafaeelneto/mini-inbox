import { onScopeDispose, ref } from 'vue'
import { HubConnectionBuilder, LogLevel } from '@microsoft/signalr'
import type { MessageDto } from '../services/messages'

export type HubStatus = 'connecting' | 'connected' | 'reconnecting' | 'disconnected'

export function useMessageHub(handlers: {
  onMessage: (message: MessageDto) => void
  onConnected?: () => void,
  onStartFailed?: () => void
}) {
  const status = ref<HubStatus>('connecting')
  let stopped = false

  const connection = new HubConnectionBuilder()
    .withUrl('/hubs/inbox')
    .withAutomaticReconnect([0, 2_000, 5_000, 10_000, 30_000])
    .configureLogging(LogLevel.Warning)
    .build()

  connection.on('MessageReceived', handlers.onMessage)

  connection.onreconnecting(() => { status.value = 'reconnecting' })
  connection.onreconnected(() => {
    status.value = 'connected'
    handlers.onConnected?.()          // we may have missed messages while offline
  })
  connection.onclose(() => {          // automatic reconnect gave up
    status.value = 'disconnected'
    if (!stopped) void startWithRetry()
  })

  // withAutomaticReconnect does NOT cover the first start() failing; that's on us
  async function startWithRetry(attempt = 0): Promise<void> {
    if (stopped) return
    try {
      await connection.start()
      status.value = 'connected'
      handlers.onConnected?.()
    } catch {
      status.value = 'disconnected'
      handlers.onStartFailed?.()
      setTimeout(() => void startWithRetry(attempt + 1), Math.min(30_000, 1_000 * 2 ** attempt))
    }
  }

  void startWithRetry()

  onScopeDispose(() => {              // component unmounted: close the socket
    stopped = true
    void connection.stop()
  })

  return { status }
}