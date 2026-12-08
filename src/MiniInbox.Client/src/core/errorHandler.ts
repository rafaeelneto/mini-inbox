import { readonly, ref, type App } from 'vue';
import type { Router } from 'vue-router';
import { apiErrorMessage, isApiError } from '@/utils/apiError';

/**
 * The safety net for errors no screen caught: a component threw while rendering, an
 * event handler rejected, a promise nobody awaited failed. Screens still handle the
 * errors they expect (with apiErrorMessage) where the user can act on them; this only
 * makes sure nothing fails silently. App.vue shows the message from useGlobalError().
 */

const UNEXPECTED = 'Something went wrong. Try again, or reload the page if it keeps happening.';

const current = ref<string | null>(null);

export function useGlobalError() {
  return {
    message: readonly(current),
    dismiss: () => (current.value = null),
  };
}

function isIgnored(error: unknown): boolean {
  if (isApiError(error, 401)) return true;
  if (error instanceof Error && (error.name === 'AbortError' || error.name === 'CanceledError')) return true;
  return false;
}

const reported = new WeakSet<object>();

/** Logs any error and shows the user a message. Exported for tests and for code that wants the same fallback. */
export function reportError(error: unknown, context = 'unhandled') {
  if (isIgnored(error)) return;
  if (error && typeof error === 'object') {
    if (reported.has(error)) return;
    reported.add(error);
  }
  console.error(`[${context}]`, error);
  current.value = apiErrorMessage(error, UNEXPECTED);
}
const CHUNK_LOAD_FAILED =
  /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i;
const RELOADED_KEY = 'chunk-reload';

export function installErrorHandler(app: App, router: Router) {
  app.config.errorHandler = (error, _instance, info) => reportError(error, `vue: ${info}`);

  window.addEventListener('unhandledrejection', (event) => {
    event.preventDefault();
    reportError(event.reason, 'unhandledrejection');
  });

  window.addEventListener('error', (event) => {
    if (event.error) reportError(event.error, 'window');
  });

  router.onError((error, to) => {
    if (error instanceof Error && CHUNK_LOAD_FAILED.test(error.message) && !sessionStorage.getItem(RELOADED_KEY)) {
      sessionStorage.setItem(RELOADED_KEY, '1');
      window.location.assign(to.fullPath);
      return;
    }
    reportError(error, 'router');
  });
  router.afterEach(() => sessionStorage.removeItem(RELOADED_KEY));
}
