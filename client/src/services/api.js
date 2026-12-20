const BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// Small fetch wrapper: attaches the JWT, parses JSON, throws readable errors.
async function api(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = localStorage.getItem('skillswap_token');
  if (auth && token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Cannot reach the server. Is the API running on port 5000?');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = data.errors?.map((e) => e.message).join(' ');
    throw new Error(detail || data.message || `Request failed (${res.status})`);
  }
  return data;
}

export const authApi = {
  register: (payload) => api('/auth/register', { method: 'POST', body: payload, auth: false }),
  login: (payload) => api('/auth/login', { method: 'POST', body: payload, auth: false }),
  me: () => api('/auth/me'),
};
export const usersApi = {
  browse: ({ search = '', category = '' } = {}) => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (category) params.set('category', category);
    const qs = params.toString();
    return api(`/users${qs ? `?${qs}` : ''}`);
  },
  updateProfile: (payload) => api('/users/me', { method: 'PUT', body: payload }),
};
export const requestsApi = {
  create: (payload) => api('/requests', { method: 'POST', body: payload }),
  list: (box) => api(`/requests${box ? `?box=${box}` : ''}`),
  updateStatus: (id, status) => api(`/requests/${id}`, { method: 'PATCH', body: { status } }),
};

export const CATEGORIES = ['Programming', 'Design', 'Music', 'Languages', 'Academics', 'Sports', 'Business', 'Other'];
