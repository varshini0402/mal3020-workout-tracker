import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';
import { request } from './api';

// A fake fetch that replies with a status and some JSON
function mockFetch(status, data) {
  return vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(data)
  });
}

describe('request() helper', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  test('sends the token in the Authorization header', async () => {
    const fetchMock = mockFetch(200, {});
    vi.stubGlobal('fetch', fetchMock);
    await request('/workouts', { token: 'abc' });
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('http://localhost:3000/api/workouts');
    expect(options.headers.Authorization).toBe('Bearer abc');
  });

  test('sends no Authorization header when there is no token', async () => {
    const fetchMock = mockFetch(200, {});
    vi.stubGlobal('fetch', fetchMock);
    await request('/auth/login');
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBeUndefined();
  });

  test('sends the body as JSON with the chosen method', async () => {
    const fetchMock = mockFetch(200, {});
    vi.stubGlobal('fetch', fetchMock);
    await request('/workouts', { method: 'POST', body: { type: 'gym' } });
    const options = fetchMock.mock.calls[0][1];
    expect(options.method).toBe('POST');
    expect(options.body).toBe(JSON.stringify({ type: 'gym' }));
  });

  test('throws the server error message when the reply is not ok', async () => {
    vi.stubGlobal('fetch', mockFetch(400, { error: 'Invalid workout' }));
    await expect(request('/workouts', { method: 'POST', body: {} }))
      .rejects.toThrow('Invalid workout');
  });

  test('clears the saved login on a 401 when a token was sent', async () => {
    localStorage.setItem('session', 'old-login');
    vi.stubGlobal('fetch', mockFetch(401, { error: 'Invalid token' }));
    await expect(request('/workouts', { token: 'old' })).rejects.toThrow('Invalid token');
    expect(localStorage.getItem('session')).toBeNull();
  });

  test('does not log the user out on a 401 without a token (wrong password)', async () => {
    localStorage.setItem('session', 'keep-me');
    vi.stubGlobal('fetch', mockFetch(401, { error: 'Wrong password' }));
    await expect(request('/auth/login', { method: 'POST', body: {} })).rejects.toThrow('Wrong password');
    expect(localStorage.getItem('session')).toBe('keep-me');
  });
});