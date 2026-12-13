const BASE = '/api/decisions';

// Thin fetch wrapper: JSON in/out, and failures become Errors carrying field details.
async function request(path = '', { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(BASE + path, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Cannot reach the server. Is the API running?');
  }
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(data?.error?.message || `Request failed (${res.status})`);
    err.details = data?.error?.details || [];
    throw err;
  }
  return data;
}

const clean = (obj) => Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== '' && v != null));

export const api = {
  list: (params = {}) => request('?' + new URLSearchParams(clean(params))),
  get: (id) => request(`/${id}`),
  create: (body) => request('', { method: 'POST', body }),
  update: (id, body) => request(`/${id}`, { method: 'PATCH', body }),
  setStatus: (id, status, outcome) => request(`/${id}/status`, { method: 'PATCH', body: { status, outcome } }),
  supersede: (id, by) => request(`/${id}/supersede`, { method: 'POST', body: { by } }),
  remove: (id) => request(`/${id}`, { method: 'DELETE' }),
  stats: () => request('/stats'),
  timeline: () => request('/timeline'),
};
