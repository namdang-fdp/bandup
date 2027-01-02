import type { components } from '~/lib/api/schema';
import { listening } from './listening';
import { giveTicket } from './room';
import { speaking, speakingRoutes } from './speaking';
import { study } from './study';
import { takeTests } from './tests';

type Schemas = components['schemas'];
export type Answer = {
    status?: number;
    body?: unknown;
    cookies?: string[];
    headers?: Record<string, string>;
    /** Done, but the connection breaks before the reply. */
    drop?: boolean;
};
export type Request = {
    body: unknown;
    query: URLSearchParams;
    /** Something the run has to have seen. */
    note: (what: string) => void;
    /** Something the app must not do. */
    wrong: (what: string) => void;
};

const user = '7b0c1c5e-0000-4000-8000-000000000001';
const session: Schemas['Principal'] = {
    id: user,
    displayName: 'Lan',
    permissions: [],
    adminAccess: 'NONE',
};
let profile: Schemas['ProfileResponse'] = {
    avatarUrl: null,
    bio: null,
    coverUrl: null,
    displayName: 'Lan',
    examDate: null,
    explanationLocale: 'vi',
    handle: null,
    handleChangeableAt: null,
    joinedAt: '2026-11-02T02:00:00Z',
    onboarding: ['GOAL', 'HABIT', 'START'],
    targetExam: 'VSTEP',
    targetLevel: 'B2',
    timezone: 'Asia/Ho_Chi_Minh',
    uiLocale: null,
    visible: false,
};

const data = (value: unknown, status = 200): Answer => ({
    status,
    body: { data: value },
});

/** What Spring would answer for this one learner. Undefined for an address the app must not call. */
export function routes(
    method: string,
    path: string,
    request: Request,
): Answer | undefined {
    const { body } = request;
    switch (`${method} ${path}`) {
        case 'GET /auth/me':
            return data(session);
        case 'GET /profile':
            return data(profile);
        case 'PUT /profile':
            profile = {
                ...profile,
                ...(body as Schemas['UpdateProfileRequest']),
            };
            return data(profile);
        case 'PUT /profile/ui-locale':
            profile = {
                ...profile,
                ...(body as Schemas['UpdateUiLocaleRequest']),
            };
            return data(profile);
    }
    if (/^POST \/speaking\/sessions\/[\w-]+\/ticket$/.test(`${method} ${path}`))
        return speaking.invited()
            ? data({ ticket: giveTicket() })
            : { status: 409, body: { error: 'NOT_YOUR_TURN' } };
    return (
        listening(method, path, request) ??
        speakingRoutes(method, path, request) ??
        takeTests(method, path, request) ??
        study(method, path, request)
    );
}
