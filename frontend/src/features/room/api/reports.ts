import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

export type Report = components['schemas']['ReportRequest'];
export type ReportReason = Report['reason'];
export const reasons: ReportReason[] = [
    'HARASSMENT',
    'SEXUAL',
    'HATE_OR_VIOLENCE',
    'SPAM',
    'OTHER',
];

export const sendReport = (roomId: string, report: Report) =>
    apiClient.post(`/rooms/${roomId}/reports`, report);
