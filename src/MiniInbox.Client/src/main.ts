import { createApp } from 'vue';
import { createPinia } from 'pinia';
import './styles/main.css';
import App from './App.vue';
import { router } from './router';
import { getEventBus } from './core/EventBus';
import { installErrorHandler } from './core/errorHandler';

const app = createApp(App);
app.use(createPinia());
app.use(router);
installErrorHandler(app, router);

getEventBus().on('auth:logout', ({ reason }) => {
  if (reason !== 'expired') return;
  const current = router.currentRoute.value;
  if (current.name !== 'login') void router.push({ name: 'login', query: { returnUrl: current.fullPath } });
});

app.mount('#app');
