
import { CONFIG } from '../config';
import { store } from '../store/store';
import { setCredentials, logout as logoutAction } from '../store/authSlice';

interface RequestOptions extends RequestInit {
  data?: any;
  responseType?: 'json' | 'text' | 'blob';
}

let isRefreshing = false;
let refreshPromise: Promise<string | null> | null = null;

async function request<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const { data, headers, responseType = 'json', ...customConfig } = options;
  const accessToken = localStorage.getItem(CONFIG.TOKEN_KEY);

  const defaultHeaders: Record<string, string> = {
    'ngrok-skip-browser-warning': 'true',
    'Accept': responseType === 'blob' ? '*/*' : 'application/json, text/plain, */*',
  };

  if (!(data instanceof FormData) && !headers?.['Content-Type']) {
    defaultHeaders['Content-Type'] = 'application/json';
  }

  if (accessToken && accessToken !== 'null' && accessToken !== 'undefined') {
    defaultHeaders['Authorization'] = `Bearer ${accessToken}`;
  }

  const config: RequestInit = {
    method: options.method || (data ? 'POST' : 'GET'),
    ...customConfig,
    headers: {
      ...defaultHeaders,
      ...headers,
    },
  };

  if (data) {
    config.body = data instanceof FormData ? data : JSON.stringify(data);
  }

  const fullUrl = endpoint.startsWith('http') ? endpoint : `${CONFIG.API_BASE_URL}${endpoint}`;
  
  try {
    let response = await fetch(fullUrl, config);

    // Handle session expiration for all requests, including media fetches
    if (response.status === 401 && !endpoint.includes('/auth/refresh-token')) {
      const refreshToken = localStorage.getItem(CONFIG.REFRESH_TOKEN_KEY);
      if (refreshToken && refreshToken !== 'null') {
        const newAccessToken = await handleRefreshToken(refreshToken);
        if (newAccessToken) {
          const retryHeaders = { 
            ...defaultHeaders, 
            ...headers, 
            'Authorization': `Bearer ${newAccessToken}` 
          };
          response = await fetch(fullUrl, { ...config, headers: retryHeaders });
        } else {
          handleAuthFailure();
          throw new Error('Session expired');
        }
      }
    }

    if (!response.ok) {
        const text = await response.text();
        let errorMsg = response.statusText;
        try {
            const errJson = JSON.parse(text);
            errorMsg = errJson.message || errorMsg;
        } catch(e) {}
        throw new Error(errorMsg || `Server Error (${response.status})`);
    }

    if (responseType === 'blob') {
      return await response.blob() as any;
    }

    const text = await response.text();
    try {
      return text ? JSON.parse(text) : null;
    } catch (e) {
      return text as any;
    }
  } catch (error: any) {
    if (error.message === 'Failed to fetch') {
      throw new Error('Connection failed: Server unreachable.');
    }
    throw error;
  }
}

async function handleRefreshToken(refreshToken: string): Promise<string | null> {
  if (isRefreshing) return refreshPromise;
  isRefreshing = true;
  refreshPromise = (async () => {
    try {
      const response = await fetch(`${CONFIG.API_BASE_URL}/auth/refresh-token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'ngrok-skip-browser-warning': 'true' },
        body: JSON.stringify({ refreshToken }),
      });
      if (!response.ok) throw new Error('Refresh failed');
      const data = await response.json();
      store.dispatch(setCredentials({ user: data.user, accessToken: data.accessToken, refreshToken: data.refreshToken || refreshToken }));
      return data.accessToken;
    } catch (error) {
      return null;
    } finally {
      isRefreshing = false;
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

function handleAuthFailure() {
  store.dispatch(logoutAction());
}

export const api = {
  get: <T>(endpoint: string, options?: RequestOptions) => request<T>(endpoint, { ...options, method: 'GET' }),
  post: <T>(endpoint: string, data: any, options?: RequestOptions) => request<T>(endpoint, { ...options, method: 'POST', data }),
  refreshToken: async (): Promise<string | null> => {
    const refreshToken = localStorage.getItem(CONFIG.REFRESH_TOKEN_KEY);
    if (refreshToken && refreshToken !== 'null') {
      return await handleRefreshToken(refreshToken);
    }
    return null;
  },
  upload: async (file: File): Promise<{ url: string; mimeType: string }> => {
    const formData = new FormData();
    formData.append('file', file);
    const result = await request<any>('/files/upload', { method: 'POST', data: formData });
    
    let finalUrl = '';
    let mimeType = result?.mimeType || file.type || 'application/octet-stream';

    if (result && result.sharedLink) {
        finalUrl = result.sharedLink;
    } else if (result && result.url) {
        finalUrl = result.url;
    }
    
    if (!finalUrl) {
        throw new Error('Invalid upload response structure from server');
    }

    /**
     * NORMALIZATION:
     * If backend returns http://localhost:8000/api/files/share/...
     * Replacing origin with CONFIG.API_BASE_URL ensures the link is accessible
     * via the ngrok proxy. This handles potential double /api prefixes correctly.
     */
    if (finalUrl.includes('localhost:8000')) {
        finalUrl = finalUrl.replace('http://localhost:8000', CONFIG.API_BASE_URL);
    }

    return { url: finalUrl, mimeType };
  },
  getFileBlob: async (url: string): Promise<Blob> => {
    // Route through request to benefit from Auth header and token refresh
    return request<Blob>(url, { responseType: 'blob' });
  },
  logout: async () => {
    const refreshToken = localStorage.getItem(CONFIG.REFRESH_TOKEN_KEY);
    const accessToken = localStorage.getItem(CONFIG.TOKEN_KEY);
    handleAuthFailure();
    try {
      if (refreshToken && accessToken) {
        await fetch(`${CONFIG.API_BASE_URL}/auth/logout`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'ngrok-skip-browser-warning': 'true', 'Authorization': `Bearer ${accessToken}` },
          body: JSON.stringify({ refreshToken })
        });
      }
    } catch (e) {}
  }
};
