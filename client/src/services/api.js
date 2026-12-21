if (import.meta.env.PROD && !import.meta.env.VITE_API_URL) {
  // Fail loudly instead of silently calling localhost from a deployed site.
  console.error('[SkillSwap] VITE_API_URL is not set for this production build — API calls will fail. Set it in your hosting dashboard and redeploy.');
}
const BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
export const API_ORIGIN = BASE.replace(/\/api\/?$/, '');
export const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || API_ORIGIN;

// Avatar paths are stored relative (/uploads/...); resolve against the API origin.
export const resolveAvatar = (url) => (!url ? '' : url.startsWith('http') ? url : `${API_ORIGIN}${url}`);

async function api(path, { method='GET', body, auth=true, formData } = {}) {
  const headers = {};
  if (!formData) headers['Content-Type'] = 'application/json';
  const token = localStorage.getItem('skillswap_token');
  if (auth && token) headers.Authorization = `Bearer ${token}`;
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method, headers,
      body: formData || (body ? JSON.stringify(body) : undefined),
    });
  } catch {
    throw new Error('Cannot reach the server. Is the API running?');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = data.errors?.map((e) => e.message).join(' ');
    throw new Error(detail || data.message || `Request failed (${res.status})`);
  }
  return data;
}

export const authApi = {
  register: (payload) => api('/auth/register', { method:'POST', body:payload, auth:false }),
  login: (payload) => api('/auth/login', { method:'POST', body:payload, auth:false }),
  me: () => api('/auth/me'),
  verifyEmail: (token) => api('/auth/verify-email', { method:'POST', body:{token}, auth:false }),
  resendVerification: () => api('/auth/resend-verification', { method:'POST' }),
  forgotPassword: (email) => api('/auth/forgot-password', { method:'POST', body:{email}, auth:false }),
  resetPassword: (token, password) => api('/auth/reset-password', { method:'POST', body:{token,password}, auth:false }),
};
export const usersApi = {
  browse: ({ search='', category='', page=1, limit=9, sort='match', minMatch=0, perfectSwap=false } = {}) => {
    const params = new URLSearchParams({ page, limit, sort });
    if (search) params.set('search', search);
    if (category) params.set('category', category);
    if (minMatch) params.set('minMatch', minMatch);
    if (perfectSwap) params.set('perfectSwap', 'true');
    return api(`/users?${params.toString()}`);
  },
  outcomes: () => api('/users/me/outcomes'),
  recommendations: (limit=6) => api(`/users/recommendations?limit=${limit}`),
  get: (id) => api(`/users/${id}`),
  updateProfile: (payload) => api('/users/me', { method:'PUT', body:payload }),
  uploadAvatar: (file) => {
    const formData = new FormData();
    formData.append('avatar', file);
    return api('/users/me/avatar', { method:'POST', formData });
  },
  deleteAvatar: () => api('/users/me/avatar', { method:'DELETE' }),
};
export const requestsApi = {
  create: (payload) => api('/requests', { method:'POST', body:payload }),
  list: (box) => api(`/requests${box ? `?box=${box}` : ''}`),
  updateStatus: (id, status) => api(`/requests/${id}`, { method:'PATCH', body:{status} }),
};
export const chatApi = {
  partners: () => api('/chat/partners'),
  conversations: () => api('/chat/conversations'),
  messagesWith: (userId) => api(`/chat/with/${userId}`),
  send: (recipientId, text) => api('/chat/messages', { method:'POST', body:{recipientId,text} }),
  markRead: (conversationId) => api(`/chat/conversations/${conversationId}/read`, { method:'PATCH' }),
};
export const notificationsApi = {
  list: (page=1, limit=20) => api(`/notifications?page=${page}&limit=${limit}`),
  markRead: (id) => api(`/notifications/${id}/read`, { method:'PATCH' }),
  markAllRead: () => api('/notifications/read-all', { method:'PATCH' }),
};
export const reviewsApi = {
  create: (payload) => api('/reviews', { method:'POST', body:payload }),
  forUser: (id) => api(`/reviews/user/${id}`),
};
export const CATEGORIES = ['Programming','Design','Music','Languages','Academics','Sports','Business','Other'];

export const creditsApi = {
  wallet: (page=1, limit=20) => api(`/credits/me?page=${page}&limit=${limit}`),
};
export const mentorshipsApi = {
  create: (payload) => api('/mentorships', { method:'POST', body:payload }),
  list: () => api('/mentorships'),
  updateStatus: (id, status) => api(`/mentorships/${id}`, { method:'PATCH', body:{status} }),
  updateGoals: (id, goals) => api(`/mentorships/${id}/goals`, { method:'PUT', body:{goals} }),
};
export const sessionsApi = {
  create: (payload) => api('/sessions', { method:'POST', body:payload }),
  list: (when) => api(`/sessions${when ? `?when=${when}` : ''}`),
  listByStatus: (status) => api(`/sessions?status=${encodeURIComponent(status)}`),
  updateStatus: (id, status, progressNotes) => api(`/sessions/${id}`, { method:'PATCH', body:{status, progressNotes} }),
  // Learner confirms a taught session -> credits release to the teacher.
  confirm: (id) => api(`/sessions/${id}/confirm`, { method:'POST' }),
  // Learner disputes -> credits stay frozen pending admin resolution.
  dispute: (id, reason) => api(`/sessions/${id}/dispute`, { method:'POST', body:{ reason } }),
};
export const projectsApi = {
  create: (payload) => api('/projects', { method:'POST', body:payload }),
  list: ({ search='', category='', status='', mine=false, page=1, limit=12 } = {}) => {
    const params = new URLSearchParams({ page, limit });
    if (search) params.set('search', search);
    if (category) params.set('category', category);
    if (status) params.set('status', status);
    if (mine) params.set('mine', '1');
    return api(`/projects?${params.toString()}`);
  },
  get: (id) => api(`/projects/${id}`),
  update: (id, payload) => api(`/projects/${id}`, { method:'PATCH', body:payload }),
  apply: (id, payload) => api(`/projects/${id}/apply`, { method:'POST', body:payload }),
  decide: (id, applicationId, status) => api(`/projects/${id}/applications/${applicationId}`, { method:'PATCH', body:{status} }),
  createTask: (id, payload) => api(`/projects/${id}/tasks`, { method:'POST', body:payload }),
  updateTask: (id, taskId, payload) => api(`/projects/${id}/tasks/${taskId}`, { method:'PATCH', body:payload }),
};
export const portfolioApi = {
  create: (formData) => api('/portfolio', { method:'POST', formData }),
  forUser: (id) => api(`/portfolio/user/${id}`),
  remove: (id) => api(`/portfolio/${id}`, { method:'DELETE' }),
  endorse: (id, feedback) => api(`/portfolio/${id}/endorse`, { method:'POST', body:{feedback} }),
};
export const communitiesApi = {
  create: (payload) => api('/communities', { method:'POST', body:payload }),
  list: ({ search='', type='', mine=false } = {}) => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (type) params.set('type', type);
    if (mine) params.set('mine', '1');
    const qs = params.toString();
    return api(`/communities${qs ? `?${qs}` : ''}`);
  },
  get: (id) => api(`/communities/${id}`),
  update: (id, payload) => api(`/communities/${id}`, { method:'PATCH', body:payload }),
  join: (id) => api(`/communities/${id}/join`, { method:'POST' }),
  leave: (id) => api(`/communities/${id}/leave`, { method:'POST' }),
  createEvent: (id, payload) => api(`/communities/${id}/events`, { method:'POST', body:payload }),
  rsvp: (id, eventId, attending) => api(`/communities/${id}/events/${eventId}/rsvp`, { method:'POST', body:{attending} }),
};
export const statsApi = {
  get: () => api('/stats', { auth:false }),
};
export const DAYS = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
export const TIME_SLOTS = ['morning','afternoon','evening'];

// ---- Organisations, challenges, applications, reports, admin ----
// Response shapes are handled defensively in pages (list may be a bare array
// or wrapped, e.g. { challenges, pagination } / { challenges, pages, total }).
const qs = (obj) => {
  const params = new URLSearchParams();
  Object.entries(obj).forEach(([k, v]) => {
    if (v !== '' && v !== undefined && v !== null && v !== false) params.set(k, v === true ? '1' : v);
  });
  const s = params.toString();
  return s ? `?${s}` : '';
};
export const organisationsApi = {
  list: ({ type = '', city = '', search = '', verifiedOnly = false } = {}) =>
    api(`/organisations${qs({ type, city, search, verifiedOnly })}`),
  get: (id) => api(`/organisations/${id}`),
  updateMe: (payload) => api('/organisations/me', { method: 'PUT', body: payload }),
  uploadLogo: (file) => {
    const formData = new FormData();
    formData.append('logo', file);
    return api('/organisations/me/logo', { method: 'POST', formData });
  },
  dashboard: () => api('/organisations/me/dashboard'),
};
export const challengesApi = {
  list: ({ search = '', skill = '', category = '', compensationType = '', mode = '', city = '', eligibility = '', page = 1, limit = 12 } = {}) =>
    api(`/challenges${qs({ search, skill, category, compensationType, mode, city, eligibility, page, limit })}`),
  get: (id) => api(`/challenges/${id}`),
  create: (payload) => api('/challenges', { method: 'POST', body: payload }),
  update: (id, payload) => api(`/challenges/${id}`, { method: 'PUT', body: payload }),
  publish: (id) => api(`/challenges/${id}/publish`, { method: 'POST' }),
  close: (id) => api(`/challenges/${id}/close`, { method: 'POST' }),
  mine: () => api('/challenges/mine'),
  apply: (id, payload) => api(`/challenges/${id}/apply`, { method: 'POST', body: payload }),
  applications: (id) => api(`/challenges/${id}/applications`),
  acceptTerms: (id) => api(`/challenges/${id}/accept-terms`, { method: 'POST' }),
  workspace: (id) => api(`/challenges/${id}/workspace`),
  createTask: (id, payload) => api(`/challenges/${id}/tasks`, { method: 'POST', body: payload }),
  updateTask: (id, taskId, payload) => api(`/challenges/${id}/tasks/${taskId}`, { method: 'PATCH', body: payload }),
  announce: (id, payload) => api(`/challenges/${id}/announcements`, { method: 'POST', body: payload }),
  submitWork: (id, payload) => api(`/challenges/${id}/submissions`, { method: 'POST', body: payload }),
  reviewSubmission: (submissionId, payload) => api(`/submissions/${submissionId}/review`, { method: 'PATCH', body: payload }),
  complete: (id, payload) => api(`/challenges/${id}/complete`, { method: 'POST', body: payload }),
};
export const applicationsApi = {
  mine: () => api('/applications/mine'),
  setStatus: (id, payload) => api(`/applications/${id}/status`, { method: 'PATCH', body: payload }),
  withdraw: (id) => api(`/applications/${id}/withdraw`, { method: 'POST' }),
};
export const verifiedCompletionsApi = {
  forStudent: (studentId) => api(`/verified-completions/student/${studentId}`),
};
export const reportsApi = {
  create: (payload) => api('/reports', { method: 'POST', body: payload }),
  mine: () => api('/reports/mine'),
};
export const adminApi = {
  organisations: (status = '') => api(`/admin/organisations${qs({ status })}`),
  verifyOrganisation: (id, payload) => api(`/admin/organisations/${id}/verify`, { method: 'PATCH', body: payload }),
  challenges: () => api('/admin/challenges'),
  moderateChallenge: (id, payload) => api(`/admin/challenges/${id}/moderate`, { method: 'PATCH', body: payload }),
  reports: (status = '') => api(`/admin/reports${qs({ status })}`),
  updateReport: (id, payload) => api(`/admin/reports/${id}`, { method: 'PATCH', body: payload }),
  metrics: () => api('/admin/metrics'),
  disputedSessions: () => api('/admin/sessions?status=disputed'),
  resolveSession: (id, outcome) => api(`/admin/sessions/${id}/resolve`, { method:'POST', body:{ outcome } }),
};
export const ORG_TYPES = [
  ['small-business', 'Small business'],
  ['startup', 'Startup'],
  ['ngo', 'NGO'],
];
export const REPORT_REASONS = [
  ['fake-certificate', 'Fake or misleading certificate'],
  ['suspicious', 'Suspicious organisation / activity'],
  ['payment-issue', 'Payment issue'],
  ['misleading', 'Misleading challenge description'],
  ['other', 'Other'],
];
// Defensive list extraction: bare array or { <key>: [...] } wrappers.
export const listFrom = (data, ...keys) => {
  if (Array.isArray(data)) return data;
  for (const k of keys) if (Array.isArray(data?.[k])) return data[k];
  return [];
};
