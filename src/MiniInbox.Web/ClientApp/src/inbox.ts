import { createApp } from 'vue'
import InboxThread from './InboxThread.vue'
import type { InboxInitialState } from './types'

const mountEl = document.getElementById('inbox-island')
const stateEl = document.getElementById('inbox-initial-state')

if (mountEl && stateEl?.textContent) {
  const initial = JSON.parse(stateEl.textContent) as InboxInitialState
  createApp(InboxThread, { initial }).mount(mountEl)
}