export type ProblemDetails = {
  title?: string;
  detail?: string;
  status?: number;
  errors?: Record<string, string[]>;
};

export class ApiError extends Error {
  readonly status: number | undefined;
  readonly problem: unknown;
  readonly timedOut: boolean;

  constructor(status: number | undefined, message: string, problem?: unknown, options: { timedOut?: boolean } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.problem = problem;
    this.timedOut = options.timedOut ?? false;
  }
}
export type StatusMessages = Partial<Record<number, string>>;

export const GENERIC_ERROR = 'Something went wrong. Try again.';

const NETWORK = 'Network error. Check your connection.';
const TIMEOUT = 'The server took too long to respond.';

const STATUS_MESSAGES: StatusMessages = {
  401: 'Your session has expired. Sign in again.',
  403: 'You don’t have permission to do that.',
  404: 'We couldn’t find what you were looking for.',
  429: 'Too many requests. Wait a moment and try again.',
};
const SERVER_ERROR = 'Something went wrong on our side. Try again in a moment.';

const FRAMEWORK_TITLES = new Set([
  'Bad Request',
  'Unauthorized',
  'Forbidden',
  'Not Found',
  'Method Not Allowed',
  'Conflict',
  'Unsupported Media Type',
  'Unprocessable Entity',
  'Too Many Requests',
  'Internal Server Error',
  'An error occurred while processing your request.',
  'One or more validation errors occurred.',
]);

export function problemMessage(problem: unknown): string | undefined {
  if (!problem || typeof problem !== 'object') return undefined;
  const p = problem as ProblemDetails;
  if (p.errors && typeof p.errors === 'object') {
    const first = Object.values(p.errors).flat()[0];
    if (typeof first === 'string' && first) return first;
  }
  if (typeof p.title === 'string' && p.title && !FRAMEWORK_TITLES.has(p.title)) return p.title;
  return undefined;
}

export function statusMessage(status: number | undefined): string | undefined {
  if (status === undefined) return undefined;
  if (status >= 500) return SERVER_ERROR;
  return STATUS_MESSAGES[status];
}

export function defaultApiMessage(status: number | undefined, problem: unknown, timedOut = false): string {
  if (timedOut) return TIMEOUT;
  if (status === undefined) return NETWORK;
  return problemMessage(problem) ?? statusMessage(status) ?? `Request failed (${status}).`;
}

// SignalR: "An unexpected error occurred invoking 'X' on the server. HubException: Not a member."
// Without the HubException part the server hid the details, so there is nothing to show.
const HUB_EXCEPTION = /HubException: (.+)$/s;

export function isApiError(error: unknown, ...statuses: number[]): error is ApiError {
  return error instanceof ApiError && (statuses.length === 0 || statuses.includes(error.status as number));
}

export function apiErrorMessage(error: unknown, fallback = GENERIC_ERROR, messages: StatusMessages = {}): string {
  if (error instanceof ApiError) {
    const own = error.status !== undefined ? messages[error.status] : undefined;
    if (own) return own;
    if (error.timedOut) return TIMEOUT;
    if (error.status === undefined) return error.message || NETWORK;
    return problemMessage(error.problem) ?? statusMessage(error.status) ?? fallback;
  }
  if (error instanceof Error) {
    const hub = HUB_EXCEPTION.exec(error.message);
    if (hub?.[1]) return hub[1].trim();
  }
  return fallback;
}
