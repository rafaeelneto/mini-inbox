// Legacy HTTP layer: a shared axios instance with interceptors and hand-written types.
// Newer code should prefer the generated types in ./schema.d.ts; this module stands in
// for the older axios-based client that a real codebase would still carry around.
import axios from 'axios';
import { getEventBus } from '@/core/EventBus';
import { ApiError, defaultApiMessage } from '@/utils/apiError';

export { ApiError };

// Relative baseURL: the SPA and the API share an origin (Vite proxy in dev, same server in prod)
export const http = axios.create({
  baseURL: '/api',
  timeout: 10_000,
  headers: { Accept: 'application/json' },
  xsrfCookieName: 'XSRF-TOKEN',
  xsrfHeaderName: 'X-XSRF-TOKEN',
});

// Every failure becomes one error type the UI understands
http.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    // A cancelled request is the caller's own doing, not a failure to explain: pass it through
    if (!axios.isAxiosError(error) || axios.isCancel(error)) return Promise.reject(error);

    const status = error.response?.status;

    // A 401 from /auth/login is just "wrong password", not an expired session
    if (status === 401 && !error.config?.url?.endsWith('/auth/login'))
      getEventBus().emit('auth:logout', { reason: 'expired' });

    const problem = error.response?.data;
    const timedOut = error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT';
    return Promise.reject(new ApiError(status, defaultApiMessage(status, problem, timedOut), problem, { timedOut }));
  },
);
