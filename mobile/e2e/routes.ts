import type { components } from '~/lib/api/schema';

type Schemas = components['schemas'];
export type Answer = {
    status?: number;
    body?: unknown;
    cookies?: string[];
    headers?: Record<string, string>;
};
type Request = { body: unknown; query: URLSearchParams };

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
    { body }: Request,
): Answer | undefined {
    switch (`${method} ${path}`) {
        case 'GET /auth/me':
            return data(session);
        case 'GET /profile':
            return data(profile);
        case 'PUT /profile/ui-locale':
            profile = {
                ...profile,
                ...(body as Schemas['UpdateUiLocaleRequest']),
            };
            return data(profile);
    }
}
