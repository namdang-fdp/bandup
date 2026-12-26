// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/blog/api/feedback';
import { PostReactions } from '@/features/blog/components/post-reactions';
import { AccountContext, OpenAccountContext } from '@/lib/auth/use-account';
import { takePlace } from '@/lib/auth/return-to';
import { ApiError } from '@/lib/api/errors';
import { router } from '../../navigation';
import { click, setup } from '../../render';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/blog/api/feedback');

const screen = setup();
const me = (reaction: api.Reaction | null): api.PostForMe => ({
    own: false,
    reaction,
    saved: false,
    author: { id: 'u1', displayName: 'An', handle: null, avatarUrl: null },
});
const both = (
    <>
        <PostReactions postId="p1" reactions={{ like: 4, insightful: 0 }} />
        <PostReactions
            postId="p1"
            reactions={{ like: 4, insightful: 0 }}
            words
        />
    </>
);
/** "name count pressed" of every button, above and below the article. */
const seen = () =>
    [...document.querySelectorAll('button')].map(
        (one) =>
            `${one.textContent}${one.getAttribute('aria-pressed') === 'true' ? '!' : ''}`,
    );

beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(api.getPostForMe).mockResolvedValue(me(null));
});

it('counts at once, above and below the article alike', async () => {
    await screen.render(both);
    expect(seen()).toEqual(['Thích4', 'Hữu ích', 'Thích4', 'Hữu ích']);
    await click(document.querySelectorAll('button')[0]);
    expect(api.react).toHaveBeenCalledWith('p1', 'LIKE');
    expect(seen()).toEqual(['Thích5!', 'Hữu ích', 'Thích5!', 'Hữu ích']);
    await click(document.querySelectorAll('button')[3]);
    expect(seen()).toEqual(['Thích4', 'Hữu ích1!', 'Thích4', 'Hữu ích1!']);
    await click(document.querySelectorAll('button')[1]);
    expect(api.react).toHaveBeenLastCalledWith('p1', null);
    expect(seen()).toEqual(['Thích4', 'Hữu ích', 'Thích4', 'Hữu ích']);
});

it('does not count the own reaction of before twice', async () => {
    vi.mocked(api.getPostForMe).mockResolvedValue(me('LIKE'));
    await screen.render(both);
    expect(seen()[0]).toBe('Thích4!');
    await click(document.querySelectorAll('button')[0]);
    expect(seen()[0]).toBe('Thích3');
});

it('takes it back when Spring refuses', async () => {
    vi.mocked(api.react).mockRejectedValue(new ApiError(429, 'RATE_LIMITED'));
    await screen.render(both);
    await click(document.querySelectorAll('button')[0]);
    expect(seen()[0]).toBe('Thích4');
});

it('sends visitors to sign in, and back here afterwards', async () => {
    history.replaceState(null, '', '/blog/bai-mot');
    await screen.render(
        <AccountContext.Provider value={null}>
            <OpenAccountContext.Provider value={null}>
                {both}
            </OpenAccountContext.Provider>
        </AccountContext.Provider>,
    );
    expect(seen()[0]).toBe('Thích4');
    await click(document.querySelectorAll('button')[0]);
    expect(router.push).toHaveBeenCalledWith('/auth/login');
    expect(takePlace()).toBe('/blog/bai-mot');
    expect(api.react).not.toHaveBeenCalled();
});
