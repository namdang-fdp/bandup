import axios, { type AxiosError } from 'axios';
import { toApiError } from './errors';

/** Browser client for Spring. Same origin, so the session cookie is sent automatically. */
export const apiClient = axios.create({ baseURL: '/api/v1' });

declare module 'axios' {
    interface AxiosRequestConfig {
        /** The CSRF token a write was sent with. */
        csrfToken?: string;
        resent?: boolean;
    }
}

const csrfToken = () =>
    /(?:^|; )XSRF-TOKEN=([^;]*)/.exec(document.cookie)?.[1] ?? '';

// Axios copies the XSRF-TOKEN cookie into X-XSRF-TOKEN, the names Spring uses. That cookie ends
// with the browser session while the login lasts longer, and only a GET hands out a new one.
apiClient.interceptors.request.use(async (config) => {
    if (/^(get|head|options)$/i.test(config.method ?? 'get')) return config;
    if (!csrfToken()) await apiClient.get('/auth/me').catch(() => {});
    config.csrfToken = csrfToken();
    return config;
});

// The first reads of a new browser session each bring their own token. When one lands between
// reading the cookie and sending it, the pair differs and Spring refuses before doing anything.
apiClient.interceptors.response.use(undefined, (error: unknown) => {
    const config = axios.isAxiosError(error) ? error.config : undefined;
    if (
        config?.csrfToken !== undefined &&
        !config.resent &&
        (error as AxiosError).response?.status === 403 &&
        config.csrfToken !== csrfToken()
    ) {
        return apiClient.request({ ...config, resent: true });
    }
    throw error;
});

/** Browser client for the auth service, which answers without the {data} envelope. */
export const authClient = axios.create({ baseURL: '/api/auth' });

// Mails are written in the language of the page, not of the browser.
authClient.interceptors.request.use((config) => {
    config.headers.set('Accept-Language', document.documentElement.lang);
    return config;
});

function rejectAsApiError(error: unknown): never {
    if (axios.isCancel(error) || !axios.isAxiosError(error)) throw error;
    const { response } = error;
    throw toApiError(
        response?.status ?? null,
        response?.data,
        response?.headers['x-retry-after'] ?? response?.headers['retry-after'],
    );
}
apiClient.interceptors.response.use(undefined, rejectAsApiError);
authClient.interceptors.response.use(undefined, rejectAsApiError);
