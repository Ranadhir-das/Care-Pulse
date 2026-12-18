const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

const TOKEN_STORAGE_KEY = 'carepulse_token';
const USER_STORAGE_KEY = 'carepulse_user';

let onUnauthorizedCallback = null;

export const setUnauthorizedHandler = (handler) => {
  onUnauthorizedCallback = handler;
};

export const getStoredToken = () => {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) || localStorage.getItem('token');
  } catch {
    return null;
  }
};

export const getStoredUser = () => {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY) || localStorage.getItem('user');
    if (!raw || raw === 'undefined' || raw === 'null') return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
};

export const saveAuthStorage = (token, user) => {
  try {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    // Remove legacy keys if present
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  } catch {
    // Ignore storage quota / privacy mode errors
  }
};

export const clearAuthStorage = () => {
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  } catch {
    // Ignore storage errors
  }
};

export class ApiError extends Error {
  constructor(message, status, details = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export async function apiRequest(endpoint, options = {}) {
  const { auth = true, body, headers = {}, ...rest } = options;
  const token = auth ? getStoredToken() : null;

  const finalHeaders = {
    ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...headers,
  };

  let response;
  try {
    response = await fetch(`${API_BASE}${endpoint}`, {
      ...rest,
      headers: finalHeaders,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new ApiError('Unable to reach the server. Please check your connection.', 0);
  }

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    if (response.status === 401 && auth && token && onUnauthorizedCallback) {
      onUnauthorizedCallback();
    }

    const detailMsg = Array.isArray(data?.details) && data.details.length > 0
      ? data.details.map((d) => d.message).join('. ')
      : null;

    const message =
      detailMsg ||
      data?.error ||
      data?.message ||
      `Request failed with status ${response.status}`;

    throw new ApiError(message, response.status, data?.details || null);
  }

  return data;
}

export const api = {
  get: (url, opts) => apiRequest(url, { method: 'GET', ...opts }),
  post: (url, body, opts) => apiRequest(url, { method: 'POST', body, ...opts }),
  put: (url, body, opts) => apiRequest(url, { method: 'PUT', body, ...opts }),
  patch: (url, body, opts) => apiRequest(url, { method: 'PATCH', body, ...opts }),
  delete: (url, opts) => apiRequest(url, { method: 'DELETE', ...opts }),
};
