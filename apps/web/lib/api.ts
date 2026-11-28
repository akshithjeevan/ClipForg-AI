export const API_URL =
  typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1'
    ? ''
    : process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5100';

/**
 * Ensures stored media URLs (e.g. http://localhost:5000/storage/... or :5100) work
 * seamlessly across port 3100, mobile, or a Cloudflare tunnel domain.
 */
export function resolveMediaUrl(url?: string): string {
  if (!url) return '';
  if (
    typeof window !== 'undefined' &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1'
  ) {
    return url.replace(/^https?:\/\/(localhost|127\.0\.0\.1):(5000|5100)/, '');
  }
  return url.replace(/^https?:\/\/(localhost|127\.0\.0\.1):5000/, 'http://localhost:5100');
}

export async function apiFetch<T = any>(
  endpoint: string,
  options: RequestInit = {}
): Promise<{ success: boolean; data?: T; error?: string; message?: string }> {
  const url = `${API_URL}${endpoint}`;

  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };

  // Attach token from localStorage if present
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('clipforge_token');
    if (token && !headers['Authorization']) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }

  // Only add Content-Type if body is not FormData
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  try {
    const res = await fetch(url, {
      ...options,
      headers,
      credentials: 'include',
    });

    if (res.status === 401 && typeof window !== 'undefined' && !endpoint.startsWith('/api/auth/')) {
      const refreshRes = await fetch(`${API_URL}/api/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
      });
      if (refreshRes.ok) {
        const refreshData = await refreshRes.json().catch(() => null);
        const newToken = refreshData?.data?.accessToken;
        if (newToken) {
          localStorage.setItem('clipforge_token', newToken);
          headers['Authorization'] = `Bearer ${newToken}`;
          const retryRes = await fetch(url, {
            ...options,
            headers,
            credentials: 'include',
          });
          const retryData = await retryRes.json();
          if (!retryRes.ok) {
            return {
              success: false,
              error: retryData.error || `Request failed with status ${retryRes.status}`,
            };
          }
          return retryData;
        }
      }
    }

    const data = await res.json();
    if (!res.ok) {
      return {
        success: false,
        error: data.error || `Request failed with status ${res.status}`,
      };
    }
    return data;
  } catch (error: any) {
    return {
      success: false,
      error: error.message || 'Network error connecting to API',
    };
  }
}

