// Legacy HTTP layer: a shared axios instance with interceptors and hand-written types.
// Newer code should prefer the generated types in ./schema.d.ts; this module stands in
// for the older axios-based client that a real codebase would still carry around.
import axios from 'axios'

export class ApiError extends Error {
  readonly status: number | undefined
  readonly problem: unknown   // the raw ProblemDetails body, for field errors

  constructor(status: number | undefined, message: string, problem?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.problem = problem
  }
}

export const http = axios.create({
  baseURL: `${import.meta.env.VITE_API_BASE_URL ?? ''}/api`,
  timeout: 10_000,
  headers: { Accept: 'application/json' },
  xsrfCookieName: 'XSRF-TOKEN',
  xsrfHeaderName: 'X-XSRF-TOKEN',
})

export function redirectToLogin() {
  const returnUrl = encodeURIComponent(location.pathname + location.search)
  location.assign(`/Account/Login?returnUrl=${returnUrl}`)
}

// Every failure becomes one error type the UI understands
http.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (!axios.isAxiosError(error)) return Promise.reject(error)

    const status = error.response?.status

    if (status === 401) redirectToLogin();
    
    const problem = error.response?.data
    const message =
      status === 403 ? 
      'You don\u2019t have permission to do that.' :
      error.code === 'ECONNABORTED' ? 'The server took too long to respond.'
      : !error.response ? 'Network error. Check your connection.'
      : problemMessage(problem, `Request failed (${status}).`)

    return Promise.reject(new ApiError(status, message, problem))
  },
)

function problemMessage(err: unknown, fallback: string): string {
  if (err && typeof err === 'object') {
    if ('errors' in err && err.errors && typeof err.errors === 'object') {
      const first = Object.values(err.errors as Record<string, string[]>)[0]?.[0]
      if (first) return first
    }
    if ('title' in err && typeof err.title === 'string') return err.title
  }
  return fallback
}