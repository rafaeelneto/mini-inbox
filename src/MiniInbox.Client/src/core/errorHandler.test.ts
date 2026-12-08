import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/utils/apiError';
import { reportError, useGlobalError } from './errorHandler';

describe('reportError', () => {
  const { message, dismiss } = useGlobalError();

  beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}));
  afterEach(() => {
    dismiss();
    vi.restoreAllMocks();
  });

  it('shows a generic message for unexpected errors and logs them', () => {
    reportError(new TypeError('x is undefined'));
    expect(message.value).toBe('Something went wrong. Try again, or reload the page if it keeps happening.');
    expect(console.error).toHaveBeenCalledOnce();
  });

  it('shows the API message for an uncaught API error', () => {
    reportError(new ApiError(403, 'x', { title: 'Join this conversation first.' }));
    expect(message.value).toBe('Join this conversation first.');
  });

  it('ignores 401s (the logout flow handles them) and cancellations', () => {
    reportError(new ApiError(401, 'x'));
    reportError(Object.assign(new Error('aborted'), { name: 'AbortError' }));
    expect(message.value).toBeNull();
    expect(console.error).not.toHaveBeenCalled();
  });

  it('reports the same error once', () => {
    const e = new Error('nav failed');
    reportError(e, 'router');
    dismiss();
    reportError(e, 'unhandledrejection');
    expect(message.value).toBeNull();
    expect(console.error).toHaveBeenCalledOnce();
  });
});
