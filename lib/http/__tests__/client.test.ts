import { describe, it, expect, vi, afterEach } from 'vitest';
import { HttpClient, ApiError } from '../client';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('HttpClient', () => {
  it('sends X-Client-Type: web on every request', async () => {
    let capturedClientType: string | null = null;

    vi.stubGlobal('fetch', (_url: string, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      capturedClientType = headers.get('x-client-type');
      return Promise.resolve(new Response(JSON.stringify({}), { status: 200 }));
    });

    const client = new HttpClient('http://test.example.com', 'access-tok', 'id-tok');
    await client.get('/api/v1/projects');

    expect(capturedClientType).toBe('web');
  });

  describe('error responses', () => {
    it('maps the backend {error, message} envelope onto ApiError fields', async () => {
      // Backend error shape: { "error": "<short code>", "message": "<human text>" }
      vi.stubGlobal('fetch', () =>
        Promise.resolve(
          new Response(
            JSON.stringify({
              error: 'not_found',
              message:
                'failed to discover app name: no application found matching "echo"',
            }),
            { status: 404 }
          )
        )
      );

      const client = new HttpClient('http://test.example.com');

      await expect(client.get('/api/v1/deploy/apps/status')).rejects.toMatchObject({
        name: 'ApiError',
        // .message must be the human-readable text, not the short code
        message:
          'failed to discover app name: no application found matching "echo"',
        // .code must be the short code from the "error" field
        code: 'not_found',
        statusCode: 404,
      });
    });

    it('falls back to a default message when the body has no message field', async () => {
      vi.stubGlobal('fetch', () =>
        Promise.resolve(new Response('not json', { status: 500 }))
      );

      const client = new HttpClient('http://test.example.com');

      const promise = client.get('/api/v1/projects');
      await expect(promise).rejects.toBeInstanceOf(ApiError);
      await expect(promise).rejects.toMatchObject({
        statusCode: 500,
        message: 'An unexpected error occurred',
      });
    });
  });

  describe('admin mode header', () => {
    function mockFetchOnce() {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({}),
      });
      vi.stubGlobal('fetch', fetchMock);
      return fetchMock;
    }

    it('attaches X-Admin-Mode: true when adminMode is set', async () => {
      const fetchMock = mockFetchOnce();
      const client = new HttpClient('http://api.test', 'acc', 'id', true);
      await client.get('/x');
      const headers = fetchMock.mock.calls[0][1].headers as Record<
        string,
        string
      >;
      expect(headers['X-Admin-Mode']).toBe('true');
    });

    it('omits X-Admin-Mode when adminMode is false/unset', async () => {
      const fetchMock = mockFetchOnce();
      const client = new HttpClient('http://api.test', 'acc', 'id');
      await client.get('/x');
      const headers = fetchMock.mock.calls[0][1].headers as Record<
        string,
        string
      >;
      expect(headers['X-Admin-Mode']).toBeUndefined();
    });
  });
});
