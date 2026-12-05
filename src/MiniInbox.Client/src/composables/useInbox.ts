import { ref } from 'vue'
import { MessagesService, type MessageDto } from '../services/messages'
import { ApiError } from '../api/client'
import { useMessageHub } from './useMessageHub'

export type MessageStatus = 'sent' | 'pending' | 'failed'
export type InboxMessage = MessageDto & {
  key: string            // stable v-for key: clientMessageId if we sent it, else the server id
  status: MessageStatus
}

const { getList, postSend } = MessagesService()
const byTime = (a: InboxMessage, b: InboxMessage) => Date.parse(a.sentAt) - Date.parse(b.sentAt)
const toEntry = (m: MessageDto): InboxMessage => ({ ...m, key: m.clientMessageId ?? m.id, status: 'sent' })

export function useInbox(sender: string) {
  const messages = ref<InboxMessage[]>([])
  const loading = ref(true)
  const announcement = ref('')
  const error = ref<string | null>(null)

  // Match by server id, OR by our correlation key for a message still pending in this tab
  function upsert(m: MessageDto) {
    const i = messages.value.findIndex(
      (x) => x.id === m.id || (m.clientMessageId != null && x.clientMessageId === m.clientMessageId),
    )
    if (i === -1) messages.value.push(toEntry(m))
    else messages.value[i] = toEntry(m)
    messages.value.sort(byTime)
  }

  function setStatus(key: string, status: MessageStatus) {
    const m = messages.value.find((x) => x.key === key)
    if (m) m.status = status
  }

  async function resync() {
    try {
      for (const m of await getList()) upsert(m)
    } catch { /* keep current state; the banner already says we're offline */ }
    finally { loading.value = false }
  }

  const { status } = useMessageHub({
    onMessage(m) {
      const isNew = !messages.value.some((x) => x.id === m.id)
      upsert(m)
      if (isNew && m.direction === 'Inbound') announcement.value = `New message from ${m.from}: ${m.body}`
    },
    onConnected: resync,
    onStartFailed: resync,   // a 401 here reaches the axios interceptor and sends us to /login
  })

  void resync()              // render the list right away; don't wait for the WebSocket

  async function post(clientMessageId: string, body: string) {
    setStatus(clientMessageId, 'pending')
    try {
      upsert(await postSend({ clientMessageId, body }))
      error.value = null
    } catch (e) {
      setStatus(clientMessageId, 'failed')
      error.value = e instanceof ApiError ? e.message : 'Could not send the message.'
    }
  }

  function send(body: string) {
    const clientMessageId = crypto.randomUUID()
    messages.value.push({
      id: '',
      key: clientMessageId,
      clientMessageId,
      from: sender,
      body,
      direction: 'Outbound',
      sentAt: new Date().toISOString(),
      status: 'pending',
    })
    return post(clientMessageId, body)
  }

  function retry(key: string) {
    const m = messages.value.find((x) => x.key === key)
    if (m?.status === 'failed' && m.clientMessageId) return post(m.clientMessageId, m.body)
  }

  return { messages, loading, status, announcement, error, send, retry }
}