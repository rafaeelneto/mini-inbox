import { createApp } from 'vue'
import { createPinia } from 'pinia'
import './styles/main.css'
import App from './App.vue'
import { router } from './router'
import { onUnauthorized } from './api/client'
import { useAuthStore } from './stores/auth'

const app = createApp(App)
app.use(createPinia())
app.use(router)

// Any 401 from the API means the session is gone: forget the user and go to /login.
onUnauthorized(() => {
  useAuthStore().clear()
  const current = router.currentRoute.value
  if (current.name !== 'login') void router.push({ name: 'login', query: { returnUrl: current.fullPath } })
})

app.mount('#app')
