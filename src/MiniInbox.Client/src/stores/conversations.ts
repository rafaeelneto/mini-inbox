import { defineStore } from 'pinia';
import { useEventBus } from '@/composables/useEventBus';
import { computed, ref } from 'vue';
import { ChatService, type ChatMessageDto, type ConversationDto } from '@/services/chat';

const api = ChatService();

export const useConversationsStore = defineStore('conversations', () => {
  const list = ref<ConversationDto[]>([]);
  const loaded = ref(false);

  const byId = computed(() => new Map(list.value.map((c) => [c.id, c])));
  const mine = computed(() => list.value.filter((c) => c.isMember));
  const others = computed(() => list.value.filter((c) => !c.isMember));

  function put(c: ConversationDto) {
    const i = list.value.findIndex((x) => x.id === c.id);
    if (i === -1) list.value.push(c);
    else list.value[i] = c;
    list.value.sort((a, b) => a.name.localeCompare(b.name));
  }

  async function load() {
    list.value = await api.listConversations();
    loaded.value = true;
  }

  async function create(name: string) {
    const c = await api.createConversation(name);
    put(c);
    return c;
  }

  async function join(id: number) {
    const c = await api.join(id);
    put(c);
    return c;
  }

  async function leave(id: number) {
    await api.leave(id);
    markLeft(id);
  }

  function markLeft(id: number) {
    const c = byId.value.get(id);
    if (c) put({ ...c, isMember: false, memberCount: Math.max(0, c.memberCount - 1) });
  }

  function noteMessage(m: ChatMessageDto) {
    const c = byId.value.get(m.conversationId);
    if (c && (c.lastMessageId ?? 0) < m.id) put({ ...c, lastMessageId: m.id });
  }

  // Another user may sign in next in this tab: don't show them the previous user's rooms
  useEventBus().on('auth:logout', () => {
    list.value = [];
    loaded.value = false;
  });

  return { list, loaded, byId, mine, others, load, create, join, leave, markLeft, noteMessage };
});
