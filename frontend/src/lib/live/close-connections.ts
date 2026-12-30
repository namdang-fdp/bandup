import { apiClient } from '@/lib/api/client';

/** Before signing out: the auth service knows nothing about open connections. */
export const closeConnections = () => apiClient.delete('/rooms/connections');
