import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

export type AlleyVisit = components['schemas']['AlleyVisitResponse'];

export const enterAlley = () =>
    apiClient
        .post<{ data: AlleyVisit }>('/alleys/enter')
        .then(({ data }) => data.data);

export const leaveAlley = ({ id, visitId }: AlleyVisit) =>
    apiClient.delete(`/alleys/${id}/visits/${visitId}`);
