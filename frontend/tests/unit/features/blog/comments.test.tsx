// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/blog/api/comments';
import { CommentThread } from '@/features/blog/components/comment-thread';
import { Comments } from '@/features/blog/components/comments';
import { ApiError } from '@/lib/api/errors';
import { takePlace } from '@/lib/auth/return-to';
import { AccountContext, OpenAccountContext } from '@/lib/auth/use-account';
import { router } from '../../navigation';
import { button, click, setup } from '../../render';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/blog/api/comments', async (original) => ({
    ...(await original<typeof api>()),
    getThread: vi.fn(),
    addComment: vi.fn(),
}));

const screen = setup();
const post = { kind: 'post', id: 'p1' } as const;
const test = { kind: 'test', id: 't1' } as const;
const comment = (over: Partial<api.Comment> = {}): api.Comment => ({
    id: 'c1',
    parentId: null,
    state: 'VISIBLE',
    author: { id: 'u1', displayName: 'Bình', handle: null, avatarUrl: null },
    text: '<b>chữ</b> thường',
    own: false,
    partCode: null,
    otherVersion: false,
    createdAt: '2026-12-20T03:00:00Z',
    editedAt: null,
    answerCount: 0,
    answers: [],
    ...over,
});
const thread = (comments: api.Comment[], over: Partial<api.Thread> = {}) => ({
    open: true,
    partCodes: [],
    comments,
    total: comments.length,
    ...over,
});
const page = () => document.body.textContent!;
async function type(words: string) {
    const field = document.querySelector('textarea')!;
    await act(async () => {
        Object.getOwnPropertyDescriptor(
            HTMLTextAreaElement.prototype,
            'value',
        )!.set!.call(field, words);
        field.dispatchEvent(new Event('input', { bubbles: true }));
    });
}

beforeEach(() => {
    vi.mocked(api.getThread).mockReset().mockResolvedValue(thread([]));
    vi.mocked(api.addComment).mockReset().mockResolvedValue(comment());
});

/** Plays the browser: says that the comments came into sight, or not. */
function sight(near: boolean) {
    vi.stubGlobal(
        'IntersectionObserver',
        class {
            constructor(
                private seen: (entries: { isIntersecting: boolean }[]) => void,
            ) {}
            observe() {
                this.seen([{ isIntersecting: near }]);
            }
            disconnect() {}
        },
    );
}
const asVisitor = (children: React.ReactNode) =>
    screen.render(
        <AccountContext.Provider value={null}>
            <OpenAccountContext.Provider value={null}>
                {children}
            </OpenAccountContext.Provider>
        </AccountContext.Provider>,
    );

it('asks for nothing while the reader is far away', async () => {
    sight(false);
    await asVisitor(<Comments target={post} count={3} />);
    expect(page()).toContain('Bình luận · 3');
    expect(api.getThread).not.toHaveBeenCalled();
});

it('shows visitors everything and sends them to sign in to join', async () => {
    history.replaceState(null, '', '/blog/bai-mot');
    vi.mocked(api.getThread).mockResolvedValue(
        thread([
            comment({
                author: {
                    id: null,
                    displayName: 'Bình',
                    handle: null,
                    avatarUrl: null,
                },
            }),
        ]),
    );
    await asVisitor(<CommentThread target={post} count={3} />);
    expect(page()).toContain('Bình luận · 3');
    expect(page()).toContain('chữ</b> thường');
    expect(document.querySelector('textarea')).toBeNull();
    for (const way of ['Đăng nhập để bình luận', 'Trả lời']) {
        history.replaceState(null, '', '/blog/bai-mot');
        await click(way);
        expect(router.push).toHaveBeenLastCalledWith('/auth/login');
        expect(takePlace()).toBe('/blog/bai-mot#comments');
    }
});

it('says who can read it before anybody writes', async () => {
    await screen.render(<CommentThread target={post} />);
    expect(page()).toContain('kể cả người chưa đăng nhập');
    await screen.render(<CommentThread target={test} />);
    expect(page()).not.toContain('kể cả người chưa đăng nhập');
});

it('shows words as text and keeps empty places', async () => {
    vi.mocked(api.getThread).mockResolvedValue(
        thread([
            comment({
                answerCount: 1,
                answers: [comment({ id: 'a1', text: 'Trả lời' })],
            }),
            comment({ id: 'c2', state: 'DELETED', author: null, text: null }),
            comment({ id: 'c3', state: 'HIDDEN', author: null, text: null }),
        ]),
    );
    await screen.render(<CommentThread target={post} />);
    expect(page()).toContain('<b>chữ</b> thường');
    expect(page()).toContain('Bình luận này đã bị xoá.');
    expect(page()).toContain('Bình luận này đã bị ẩn.');
    expect(page()).toContain('Trả lời');
});

it('sends a comment about a part the learner submitted', async () => {
    vi.mocked(api.getThread).mockResolvedValue(
        thread([], { partCodes: ['READING_PASSAGE_1'] }),
    );
    await screen.render(<CommentThread target={test} />);
    expect((button('Gửi') as HTMLButtonElement).disabled).toBe(true);
    await type('  Câu 5 có bẫy ');
    await click('Gửi');
    expect(api.addComment).toHaveBeenCalledWith(test, {
        text: 'Câu 5 có bẫy',
        partCode: 'READING_PASSAGE_1',
    });
});

it('keeps the words when they could not be sent', async () => {
    vi.mocked(api.addComment).mockRejectedValue(
        new ApiError(400, 'TOO_MANY_LINKS'),
    );
    await screen.render(<CommentThread target={post} />);
    await type('ba đường dẫn');
    await click('Gửi');
    expect(page()).toContain('tối đa 2 đường dẫn');
    expect(document.querySelector('textarea')!.value).toBe('ba đường dẫn');
});

it('explains why a test without an attempt shows none', async () => {
    vi.mocked(api.getThread).mockRejectedValue(
        new ApiError(403, 'COMMENTS_NEED_ATTEMPT'),
    );
    await screen.render(<CommentThread target={test} />);
    expect(page()).toContain('có thể lộ đáp án');
    expect(document.querySelector('textarea')).toBeNull();
});

it('takes the field away while comments are closed', async () => {
    vi.mocked(api.getThread).mockResolvedValue(
        thread([comment()], { open: false }),
    );
    await screen.render(<CommentThread target={post} />);
    expect(document.querySelector('textarea')).toBeNull();
    expect(button('Trả lời')).toBeUndefined();
    expect(page()).toContain('Hiện không viết bình luận ở đây được.');
});
