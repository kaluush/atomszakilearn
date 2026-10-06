import { getFirebaseIdToken } from '@/lib/firebase';

type AnyObject = Record<string, any>;

async function request(path: string, init: RequestInit = {}) {
  const token = await getFirebaseIdToken();
  const headers = new Headers(init.headers || {});
  if (!headers.has('Content-Type') && init.body) headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const response = await fetch(path, { ...init, headers });
  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : await response.text();
  if (!response.ok) {
    const error: AnyObject = new Error((data as AnyObject)?.detail || response.statusText);
    error.response = { status: response.status, data };
    throw error;
  }
  return { data };
}

function queryString(args: AnyObject = {}) {
  const params = new URLSearchParams();
  if (args.query) params.set('query', JSON.stringify(args.query));
  if (args.sort) params.set('sort', args.sort);
  if (args.skip !== undefined) params.set('skip', String(args.skip));
  if (args.limit !== undefined) params.set('limit', String(args.limit));
  if (args.fields) params.set('fields', args.fields);
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

function entity(name: string) {
  const base = `/api/v1/entities/${name}`;
  return {
    query: (args: AnyObject = {}) => request(base + queryString(args)),
    queryAll: (args: AnyObject = {}) => request(base + '/all' + queryString(args)),
    create: (args: AnyObject) => request(base, { method: 'POST', body: JSON.stringify(args.data ?? args) }),
    update: (args: AnyObject) => request(`${base}/${args.id}`, { method: 'PUT', body: JSON.stringify(args.data ?? {}) }),
    delete: (args: AnyObject) => request(`${base}/${args.id}`, { method: 'DELETE' }),
  };
}

export const client: any = {
  entities: new Proxy({}, { get: (_target, prop) => entity(String(prop)) }),
  apiCall: {
    invoke: async ({ url, method = 'GET', data, options }: AnyObject) =>
      request(url, {
        method,
        body: method === 'GET' || method === 'HEAD' ? undefined : JSON.stringify(data ?? {}),
        signal: options?.signal,
      }),
  },
};
