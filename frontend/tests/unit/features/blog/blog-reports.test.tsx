// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import * as comments from '@/features/blog/api/comments';
import * as api from '@/features/blog/api/posts';
import { BlogReports } from '@/features/blog/components/blog-reports';
import { ApiError } from '@/lib/api/errors';
import { button, click, setup } from '../../render';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/blog/api/posts');
vi.mock('@/features/blog/api/comments');

const screen = setup();
const report = (over: Partial<api.Report> = {}): api.Report => ({
    id: 'r1',
    reason: 'SPAM',
    note: null,
    createdAt: '2026-12-20T03:00:00Z',
    authorId: 'someone',
    authorName: 'Bình',
    postId: 'p1',
    postSlug: 'bai-mot',
    testId: null,
    title: 'Bài một',
    comment: null,
    ...over,
});
const list = (data: api.Report[]) =>
    vi.mocked(api.getReports).mockResolvedValue({
        data,
        meta: { total: data.length },
    });
const page = () => document.body.textContent!;

beforeEach(() => {
    vi.resetAllMocks();
});

it('shows what was reported as text and leads to the article', async () => {
    list([
        report({ reason: 'COPYRIGHT', note: '<i>Chép sách</i>' }),
        report({
            id: 'r2',
            comment: { id: 'c1', text: 'Mua khoá học ở đây' },
        }),
    ]);
    await screen.render(<BlogReports />);
    expect(page()).toContain('<i>Chép sách</i>');
    expect(page().match(/Xem trước/g)).toHaveLength(1);
    const links = [...document.querySelectorAll('li a')];
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
        '/admin/blog/p1',
        '/blog/bai-mot#comments',
    ]);
});

it('hides a comment, which also settles the report', async () => {
    list([report({ comment: { id: 'c1', text: 'Mua khoá học ở đây' } })]);
    await screen.render(<BlogReports />);
    list([]);
    await click('Ẩn bình luận');
    expect(comments.hideComment).toHaveBeenCalledWith('c1', true);
    expect(page()).toContain('Không có báo cáo nào đang mở');
});

it('reads the list again when somebody was faster', async () => {
    list([report()]);
    vi.mocked(api.closeReport).mockRejectedValue(
        new ApiError(409, 'REPORT_CLOSED'),
    );
    await screen.render(<BlogReports />);
    list([]);
    await click('Bỏ qua');
    expect(api.closeReport).toHaveBeenCalledTimes(1);
    expect(page()).toContain('Không có báo cáo nào đang mở');
});

it('leaves reports about reviewers to someone else', async () => {
    list([report({ authorId: 'author-1' })]);
    await screen.render(<BlogReports />);
    expect(page()).toContain('nên người khác sẽ xử lý');
    expect(button('Đã xử lý')).toBeUndefined();
});
