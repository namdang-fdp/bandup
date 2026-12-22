import axios from 'axios';

/** Browser client for Spring. Same origin, so the session cookie is sent automatically. */
export const apiClient = axios.create({ baseURL: '/api/v1' });
