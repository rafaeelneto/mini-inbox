import { describe, expect, it } from 'vitest';
import { ApiError, apiErrorMessage, defaultApiMessage, isApiError } from './apiError';

const api = (status: number | undefined, problem?: unknown, timedOut = false) =>
  new ApiError(status, defaultApiMessage(status, problem, timedOut), problem, { timedOut });

describe('apiErrorMessage', () => {
  it('prefers the caller message for that status', () => {
    const e = api(404, { title: 'Not Found', status: 404 });
    expect(apiErrorMessage(e, 'Could not join.', { 404: 'This conversation no longer exists.' })).toBe(
      'This conversation no longer exists.',
    );
  });

  it('shows the first validation error', () => {
    const e = api(400, { title: 'One or more validation errors occurred.', errors: { Name: ['Name is required.'] } });
    expect(apiErrorMessage(e, 'Could not create.')).toBe('Name is required.');
  });

  it('shows a title the API wrote on purpose, even on a 403', () => {
    expect(apiErrorMessage(api(403, { title: 'Join this conversation first.' }))).toBe('Join this conversation first.');
    expect(apiErrorMessage(api(401, { title: 'Email or password is incorrect.' }))).toBe(
      'Email or password is incorrect.',
    );
  });

  it('replaces framework default titles with a sentence for the status', () => {
    expect(apiErrorMessage(api(404, { title: 'Not Found' }))).toBe('We couldn’t find what you were looking for.');
    expect(apiErrorMessage(api(403, { title: 'Forbidden' }))).toBe('You don’t have permission to do that.');
    expect(apiErrorMessage(api(500, { title: 'An error occurred while processing your request.' }))).toBe(
      'Something went wrong on our side. Try again in a moment.',
    );
    expect(apiErrorMessage(api(429))).toBe('Too many requests. Wait a moment and try again.');
  });

  it('falls back to the caller message when neither the server nor the status says enough', () => {
    expect(apiErrorMessage(api(400, { title: 'Bad Request' }), 'Could not create.')).toBe('Could not create.');
    expect(apiErrorMessage(api(409), 'Could not save.')).toBe('Could not save.');
  });

  it('explains network failures and timeouts', () => {
    expect(apiErrorMessage(api(undefined), 'x')).toBe('Network error. Check your connection.');
    expect(apiErrorMessage(api(undefined, undefined, true), 'x')).toBe('The server took too long to respond.');
  });

  it('unwraps a SignalR HubException, and hides other hub errors', () => {
    const hub = new Error(
      "An unexpected error occurred invoking 'JoinConversation' on the server. HubException: Not a member.",
    );
    expect(apiErrorMessage(hub, 'Could not open.')).toBe('Not a member.');
    expect(
      apiErrorMessage(
        new Error("Cannot send data if the connection is not in the 'Connected' State."),
        'Could not open.',
      ),
    ).toBe('Could not open.');
  });

  it('uses the fallback for anything else', () => {
    expect(apiErrorMessage(new TypeError('x is undefined'), 'Could not load.')).toBe('Could not load.');
    expect(apiErrorMessage('boom')).toBe('Something went wrong. Try again.');
  });
});

describe('isApiError', () => {
  it('matches the class, and the status when given', () => {
    expect(isApiError(api(404))).toBe(true);
    expect(isApiError(api(404), 403, 404)).toBe(true);
    expect(isApiError(api(500), 404)).toBe(false);
    expect(isApiError(new Error('x'))).toBe(false);
  });
});
