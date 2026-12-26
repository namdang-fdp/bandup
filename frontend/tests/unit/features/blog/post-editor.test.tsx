// @vitest-environment jsdom
import { act, useImperativeHandle } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/blog/api/posts';
import { PostEditor } from '@/features/blog/components/post-editor';
import type { RichEditorHandle } from '@/features/blog/components/rich-editor';
import { ApiError } from '@/lib/api/errors';
import { router } from '../../navigation';
import { button, click, settle, setup } from '../../render';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/blog/api/posts', async (original) => ({
    ...(await original<typeof api>()),
    getPost: vi.fn(),
    savePost: vi.fn(),
    submitPost: vi.fn(),
    withdrawPost: vi.fn(),
    getTags: vi.fn(async () => [
        { id: 't1', name: 'Writing', slug: 'writing', posts: 0 },
    ]),
}));
/** What is in the editor. The real one needs a browser. */
let words = 'cũ';
vi.mock('@/features/blog/components/rich-editor', () => ({
    default: function Fake({
        onChange,
        handle,
    }: {
        onChange: () => void;
        handle: React.Ref<RichEditorHandle>;
    }) {
        useImperativeHandle(handle, () => ({
            json: () => ({
                type: 'doc',
                content: [
                    {
                        type: 'paragraph',
                        attrs: { textAlign: null },
                        content: [{ type: 'text', text: words }],
                    },
                ],
            }),
            set: (doc) => {
                words = doc.content![0].content![0].text!;
            },
        }));
        return <button onClick={onChange}>gõ</button>;
    },
}));

const screen = setup();
const paragraph = (text: string) => ({
    type: 'doc' as const,
    content: [
        {
            type: 'paragraph' as const,
            content: [{ type: 'text' as const, text }],
        },
    ],
});
const post = (over: Partial<api.PostDraft> = {}): api.PostDraft => ({
    id: 'p1',
    authorId: 'author-1',
    authorName: 'An',
    title: 'Tiêu đề cũ của bài',
    content: paragraph('cũ'),
    tagIds: ['t1'],
    coverImageId: null,
    visibility: 'EVERYONE',
    status: 'DRAFT',
    editVersion: 4,
    published: false,
    slug: null,
    featured: false,
    commentsLocked: false,
    pictures: [],
    problems: [],
    steps: [],
    updatedAt: '2026-12-20T03:00:00Z',
    ...over,
});
const page = () => document.body.textContent!;
const open = async (over: Partial<api.PostDraft> = {}) => {
    vi.mocked(api.getPost).mockResolvedValue(post(over));
    await screen.render(<PostEditor id="p1" />);
    // The editor is loaded apart.
    await act(async () => void (await vi.advanceTimersByTimeAsync(50)));
    await settle();
};
const wait = (ms: number) =>
    act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

beforeEach(() => {
    vi.useFakeTimers();
    words = 'cũ';
    vi.mocked(api.getPost).mockReset();
    vi.mocked(api.submitPost).mockReset().mockResolvedValue(post());
    vi.mocked(api.savePost)
        .mockReset()
        .mockImplementation(async (_id, version, body) =>
            post({ title: body.title, editVersion: version + 1 }),
        );
});
afterEach(() => vi.useRealTimers());

it('saves two seconds after the last change, on top of its version', async () => {
    await open();
    words = 'mới';
    await click('gõ');
    await wait(1500);
    await click('gõ');
    await wait(1900);
    expect(api.savePost).not.toHaveBeenCalled();
    await wait(200);
    expect(api.savePost).toHaveBeenCalledExactlyOnceWith('p1', 4, {
        title: 'Tiêu đề cũ của bài',
        // Only what Spring knows: no attributes of the editor.
        content: paragraph('mới'),
        tagIds: ['t1'],
        coverImageId: undefined,
        visibility: 'EVERYONE',
    });
    await click('gõ');
    await wait(2100);
    expect(vi.mocked(api.savePost).mock.calls[1][1]).toBe(5);
    expect(page()).toContain('Đã lưu nháp');
});

it('never overwrites another tab without asking', async () => {
    await open();
    vi.mocked(api.savePost).mockRejectedValueOnce(
        new ApiError(409, 'POST_CHANGED'),
    );
    words = 'tab này';
    await click('gõ');
    await wait(2100);
    expect(page()).toContain('vừa được sửa ở tab khác');
    await click('gõ');
    await wait(5000);
    expect(api.savePost).toHaveBeenCalledTimes(1);

    vi.mocked(api.getPost).mockResolvedValue(
        post({ editVersion: 9, content: paragraph('tab kia') }),
    );
    await click('Lấy bản mới nhất');
    expect(words).toBe('tab kia');
    await wait(5000);
    expect(api.savePost).toHaveBeenCalledTimes(1);

    words = 'tiếp';
    await click('gõ');
    await wait(2100);
    expect(vi.mocked(api.savePost).mock.calls[1][1]).toBe(9);
});

it('says whose name everyone will see before it submits', async () => {
    await open();
    await click('gõ');
    await click('Gửi duyệt');
    await wait(100);
    // What was not saved yet goes first.
    expect(api.savePost).toHaveBeenCalledTimes(1);
    const dialog = document.querySelector('[role=alertdialog]')!;
    expect(dialog.textContent).toContain('hiện tên An cho mọi người');
    await click([...dialog.querySelectorAll('button')].at(-1)!);
    expect(api.submitPost).toHaveBeenCalledWith('p1');
    expect(router.push).toHaveBeenCalledWith('/my/posts');
});

it('lists what is missing instead of submitting', async () => {
    await open({ problems: ['TEXT_SHORT', 'TAG_MISSING'] });
    await click('Gửi duyệt');
    await wait(100);
    const dialog = document.querySelector('[role=alertdialog]')!;
    expect(dialog.textContent).toContain('ít nhất 300 ký tự');
    expect(dialog.textContent).not.toContain('cho mọi người');
    const send = [...dialog.querySelectorAll('button')].at(-1)!;
    expect(send.disabled).toBe(true);
});

it('asks before a public article becomes private', async () => {
    await open({ published: true, status: 'PUBLISHED' });
    await click(document.querySelector<HTMLElement>('[value=ONLY_ME]')!);
    expect(page()).toContain('Chuyển thành riêng tư?');
    await wait(3000);
    expect(api.savePost).not.toHaveBeenCalled();
    await click('Chỉ mình tôi xem');
    await wait(2100);
    expect(vi.mocked(api.savePost).mock.calls[0][2].visibility).toBe('ONLY_ME');
});

it('cannot be changed while a reviewer reads it', async () => {
    await open({ status: 'IN_REVIEW' });
    expect(button('gõ')).toBeUndefined();
    expect(page()).toContain('đang chờ duyệt');
    await click('Rút lại để sửa');
    expect(api.withdrawPost).toHaveBeenCalledWith('p1', expect.anything());
});
