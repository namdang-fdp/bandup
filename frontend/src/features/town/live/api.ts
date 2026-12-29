import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

export type AlleyVisit = components['schemas']['AlleyVisitResponse'];

export type AlleyPerson = components['schemas']['AlleyPersonResponse'];

export const enterAlley = () =>
    apiClient
        .post<{ data: AlleyVisit }>('/alleys/enter')
        .then(({ data }) => data.data);

export const leaveAlley = ({ id, visitId }: AlleyVisit) =>
    apiClient.delete(`/alleys/${id}/visits/${visitId}`);

export const getPeople = (alleyId: string) =>
    apiClient
        .get<{ data: AlleyPerson[] }>(`/alleys/${alleyId}/people`)
        .then(({ data }) => data.data);

export const chooseNameOnly = (nameOnly: boolean) =>
    apiClient.put('/alleys/choice', { nameOnly });
