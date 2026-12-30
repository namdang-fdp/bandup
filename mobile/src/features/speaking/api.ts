import type { components } from '~/lib/api/schema';
import { http } from '~/lib/api/client';

type Schemas = components['schemas'];
export type Session = Schemas['SpeakingSessionResponse'];
export type SessionSummary = Schemas['SpeakingSummaryResponse'];
export type StartSession = Schemas['StartSpeakingRequest'];
export type Answer = Session['answers'][number];
export type Grading = NonNullable<Session['grading']>;
export type Turn = Schemas['SpeakingQueueResponse'];

const at = (id: string) => `/speaking/sessions/${encodeURIComponent(id)}`;

export const startSession = (request: StartSession) =>
    http.write<Session>('POST', '/speaking/sessions', request);

export const getSession = (id: string) => http.get<Session>(at(id));

export const listSessions = (size: number) =>
    http.list<SessionSummary>('/speaking/sessions', { page: 0, size });

/** Asks for a place in the room. Again keeps the turn. */
export const joinQueue = (id: string, usePass: boolean) =>
    http.write<Turn>('POST', `${at(id)}/queue`, { usePass });

/** Null when the learner does not wait for a place. */
export const getTurn = () =>
    http.get<Turn | undefined>('/speaking/queue').then((turn) => turn ?? null);

/** Opens the room once, within 30 seconds. */
export const getTicket = (id: string) =>
    http
        .write<Schemas['RoomTicketResponse']>(
            'POST',
            `${at(id)}/ticket`,
            undefined,
            { timeoutMs: 10_000 },
        )
        .then(({ ticket }) => ticket);

/** Gives the use back. Does nothing once the room was entered. */
export const cancelSession = (id: string) =>
    http.write('POST', `${at(id)}/cancel`);

export const gradeAgain = (id: string) =>
    http.write<Session>('POST', `${at(id)}/grading`);

export const deleteRecordings = (id: string) =>
    http.write('DELETE', `${at(id)}/recordings`);

/** Published tests with a speaking part. */
export const listSpeakingTests = () =>
    http
        .list<Schemas['TestSummaryResponse']>('/tests', {
            skill: 'SPEAKING',
            size: 100,
        })
        .then(({ data }) => data);

export const getTest = (id: string) =>
    http.get<Schemas['TestOverviewResponse']>(
        `/tests/${encodeURIComponent(id)}`,
    );

export const listExaminers = () =>
    http
        .get<Schemas['ExaminerListResponse']>('/speaking/examiners')
        .then(({ examiners }) =>
            examiners.filter(({ status }) => status === 'READY'),
        );

export const getPlan = () => http.get<Schemas['MyPlanResponse']>('/billing/me');

/** Says which page is open, and hears what is open to this person. */
export const sendPulse = (page: string) =>
    http.write<Schemas['PulseResponse']>('POST', '/pulse', { page });
