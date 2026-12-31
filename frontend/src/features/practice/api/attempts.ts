import type { AxiosResponse } from 'axios';
import { apiClient } from '@/lib/api/client';
import type { components, paths } from '@/lib/api/schema';

type Schemas = components['schemas'];
export type Attempt = Schemas['AttemptResponse'];
export type AttemptSummary = Schemas['AttemptSummaryResponse'];
export type AttemptStatus = Attempt['status'];
export type Paper = Schemas['TestPaper'];
export type PaperSection = Schemas['TestPaperSection'];
export type PaperGroup = Schemas['TestPaperGroup'];
export type PaperQuestion = Schemas['TestPaperQuestion'];
export type AttemptResult = Schemas['AttemptResultResponse'];
export type ResultQuestion = Schemas['AttemptResultQuestion'];
export type Grading = Schemas['GradingResponse'];
export type Score = Schemas['ScoreResponse'];
export type TestSummary = Schemas['TestSummaryResponse'];
export type TestOverview = Schemas['TestOverviewResponse'];
export type TestParts = Schemas['TestPartsResponse'];
export type TestPart = Schemas['TestPartResponse'];
export type TakenPart = Schemas['AttemptPartResponse'];
export type Placement = Schemas['PlacementResponse'];
export type PlacementPart = Schemas['PlacementPart'];
export type FlagReason = Schemas['FlagTestRequest']['reason'];
export type AnswerItem = Schemas['AnswerItemRequest'];
export type SectionMarks = Schemas['SectionMarksResponse'];
export type SaveMarks = Schemas['SaveMarksRequest'];
export type AttemptWords = Schemas['AttemptWordsResponse'];
export type SavedWord = Schemas['SavedWordResponse'];
export type PartDeck = Schemas['PartDeck'];
export type DeckWord = Schemas['PartDeckWord'];
export type ReadingReturn = Schemas['ReadingReturnResponse'];
export type DeckReading = Schemas['DeckReadingResponse'];

export type TestFilter = NonNullable<
    paths['/api/v1/tests']['get']['parameters']['query']
>;
export type AttemptFilter = NonNullable<
    paths['/api/v1/attempts']['get']['parameters']['query']
>;
type Page<Item> = { data: Item[]; meta: { total: number } };

const unwrap = <T>({ data }: AxiosResponse<{ data: T }>) => data.data;
const at = (id: string) => `/attempts/${encodeURIComponent(id)}`;

let ahead = 0;

/** The time on the server, which decides when an attempt is over. */
export const serverNow = () => Date.now() + ahead;

/** Counts on from this moment on the server. */
export const followServer = (now: string) => {
    ahead = Date.parse(now) - Date.now();
};

function withClock<T>(response: AxiosResponse<{ data: T }>) {
    // Without the header the clock of this machine has to do.
    ahead = Date.parse(response.headers.date) - Date.now() || 0;
    return unwrap(response);
}

/** Published tests, newest first. */
export const listTests = (params: TestFilter) =>
    apiClient
        .get<Page<TestSummary>>('/tests', { params })
        .then(({ data }) => data);

/** Every published test of the exam as its parts, newest first. */
export const listParts = (examCode: 'IELTS' | 'VSTEP') =>
    apiClient
        .get<{ data: TestParts[] }>('/tests/parts', { params: { examCode } })
        .then(unwrap);

/** The last time the learner handed in each part. */
export const listTakenParts = () =>
    apiClient.get<{ data: TakenPart[] }>('/attempts/parts').then(unwrap);

export const getTest = (id: string) =>
    apiClient
        .get<{ data: TestOverview }>(`/tests/${encodeURIComponent(id)}`)
        .then(unwrap);

export const startAttempt = (body: Schemas['StartAttemptRequest']) =>
    apiClient.post<{ data: Attempt }>('/attempts', body).then(withClock);

export const listAttempts = (params: AttemptFilter) =>
    apiClient
        .get<Page<AttemptSummary>>('/attempts', {
            params,
            // status=A&status=B: Spring does not read the brackets axios adds.
            paramsSerializer: { indexes: null },
        })
        .then(({ data }) => data);

export const getAttempt = (id: string) =>
    apiClient.get<{ data: Attempt }>(at(id)).then(withClock);

/** The questions, without their answers. Media links work for one hour. */
export const getPaper = (id: string) =>
    apiClient
        .get<{ data: Schemas['AttemptPaperResponse'] }>(`${at(id)}/paper`)
        .then(unwrap)
        .then(({ paper }) => paper);

/** Replaces these answers and keeps the others. At most 100 at a time. */
export const saveAnswers = (id: string, answers: AnswerItem[]) =>
    apiClient
        .put<{ data: Attempt }>(
            `${at(id)}/answers`,
            { answers },
            { timeout: 30_000 },
        )
        .then(unwrap);

/** What the learner left on each part, also of a mock exam. Fails while its test is an exam. */
export const getMarks = (id: string) =>
    apiClient.get<{ data: SectionMarks[] }>(`${at(id)}/marks`).then(unwrap);

/** Replaces the marks of one part. MARKS_CHANGED holds newer ones from another device. */
export const saveMarks = (id: string, sectionId: string, body: SaveMarks) =>
    apiClient
        .put<{ data: SectionMarks }>(
            `${at(id)}/sections/${encodeURIComponent(sectionId)}/marks`,
            body,
        )
        .then(unwrap);

export const submitAttempt = (id: string) =>
    apiClient.post<{ data: AttemptResult }>(`${at(id)}/submit`).then(unwrap);

/** Holds the right answers. Fails with ATTEMPT_NOT_SUBMITTED before that. */
export const getResult = (id: string) =>
    apiClient.get<{ data: AttemptResult }>(`${at(id)}/result`).then(withClock);

/** Takes one use of the plan. The grade appears in the result some seconds later. */
export const requestGrading = (id: string, questionId: string) =>
    apiClient
        .post<{ data: Grading }>(
            `${at(id)}/answers/${encodeURIComponent(questionId)}/grading`,
            undefined,
            { timeout: 30_000 },
        )
        .then(unwrap);

/** Sent again while it is open, it gives the first report back. */
export const reportTest = (id: string, body: Schemas['FlagTestRequest']) =>
    apiClient.post(`${at(id)}/flags`, body);

export const abandonAttempt = (id: string) =>
    apiClient.post(`${at(id)}/abandon`);

/** The short tests that tell where a learner starts. */
export const getPlacement = () =>
    apiClient.get<{ data: Placement }>('/placement').then(unwrap);

/** Gives the open attempt when there is one. */
export const startPlacement = (skill: PlacementPart['skill']) =>
    apiClient
        .post<{ data: Attempt }>(`/placement/${skill}/attempts`)
        .then(withClock);

/** Which test stands for a skill. Without one the skill has no short test. */
export const choosePaper = ({
    skill,
    testId,
}: {
    skill: PlacementPart['skill'];
    testId: string | null;
}) => apiClient.put(`/placement/papers/${skill}`, { testId });

export type ActivityEvent = Schemas['AttemptEventRequest'];

/** What the learner did, at most 100 at a time. An id that is sent again counts once. */
export const reportActivity = (attemptId: string, events: ActivityEvent[]) =>
    apiClient.post(
        '/analytics/events',
        { attemptId, events },
        { timeout: 30_000 },
    );

/** What there is to learn from a submitted attempt. */
export const getWords = (id: string) =>
    apiClient.get<{ data: AttemptWords }>(`${at(id)}/words`).then(unwrap);

/** One card of the deck of a part, or without one the words of an old attempt. */
export const addWords = (id: string, cardId?: string) =>
    apiClient
        .post<{ data: AttemptWords }>(`${at(id)}/words`, { cardId })
        .then(unwrap);

export const saveMeaning = (
    word: string,
    meaning: Schemas['SaveMeaningRequest'],
) =>
    apiClient
        .put<{ data: SavedWord }>(
            `/saved-words/${encodeURIComponent(word)}`,
            meaning,
        )
        .then(unwrap);

/** Parts worth doing again, because their words are known now. */
export const listReturns = () =>
    apiClient.get<{ data: ReadingReturn[] }>('/reading-returns').then(unwrap);
