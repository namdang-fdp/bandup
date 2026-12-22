import axios from 'axios';
import { toApiError } from './errors';

/** Browser client for Spring. Same origin, so the session cookie is sent automatically. */
export const apiClient = axios.create({ baseURL: '/api/v1' });

// Axios copies the XSRF-TOKEN cookie into X-XSRF-TOKEN, the names Spring uses. That cookie ends
// with the browser session while the login lasts longer, and only a GET hands out a new one.
apiClient.interceptors.request.use(async (config) => {
    const read = /^(get|head|options)$/i.test(config.method ?? 'get');
    if (!read && !/(^|; )XSRF-TOKEN=/.test(document.cookie)) {
        await apiClient.get('/auth/me').catch(() => {});
    }
    return config;
});

apiClient.interceptors.response.use(undefined, (error) => {
    if (axios.isCancel(error) || !axios.isAxiosError(error)) throw error;
    const { response } = error;
    throw toApiError(
        response?.status ?? null,
        response?.data,
        response?.headers['x-retry-after'],
    );
});
