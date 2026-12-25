// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/content/api/tests';
import { TestReview } from '@/features/content/components/test-review';
import messages from '../../../../messages/vi.json';
import { draft, media } from './fixtures';
import { button, click, setup, text } from '../../render';

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn() }),
    usePathname: () => '/admin/tests',
    useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/components/ui/goey-toaster', () => ({ gooeyToast: {} }));
vi.mock('@/features/content/api/tests');

const c = messages.content.changes;
const screen = setup();
const step = (
    id: string,
    action: api.TestReview['action'],
    day: number,
    note: string | null = null,
): api.TestReview => ({
    id,
    action,
    note,
    actorId: 'x',
    actorName: 'An',
    createdAt: `2026-12-0${day}T03:00:00Z`,
});
const version = (
    change: (test: api.TestDraft) => void = () => {},
): api.PreviousVersion => {
    const test = draft();
    change(test);
    return { ...test, at: '2026-12-01T03:00:00Z' };
};
const previous = vi.mocked(api.getPrevious);
const history = vi.mocked(api.getReviews);
const open = () =>
    screen.render(<TestReview id="test-1" />, {
        id: 'reviewer-1',
        permissions: ['content:review', 'content:publish'],
    });

beforeEach(() => {
    vi.resetAllMocks();
    history.mockResolvedValue([
        step('s-1', 'SUBMIT', 1),
        step('r-1', 'REQUEST_CHANGES', 2, 'Câu 1 <b>sai</b>'),
        step('s-2', 'SUBMIT', 3),
    ]);
    vi.mocked(api.getTest).mockResolvedValue({
        ...draft(),
        status: 'IN_REVIEW',
    });
});

it('starts with what changed and why the test was sent back', async () => {
    previous.mockResolvedValue({
        submission: version((test) => {
            test.sections[1].content.passage = '<img src=x onerror=alert(1)>';
            test.sections[1].groups[0].questions[0].answers = ['gray'];
            test.sections[0].media = [media('old', 'before.mp3')];
        }),
        original: null,
    });
    await open();
    expect(text()).toContain('3 chỗ khác so với lần gửi 01/12');
    const reason = [...document.querySelectorAll('p')].find((p) =>
        p.textContent!.startsWith(c.reason),
    );
    expect(reason!.textContent).toContain('Câu 1 <b>sai</b>');
    // What the author wrote stays text.
    expect(text()).toContain('<img src=x onerror=alert(1)>');
    expect(document.querySelector('img[src="x"]')).toBeNull();
    expect(
        [...document.querySelectorAll('del')].map((d) => d.textContent),
    ).toContain(`${c.removed} gray`);
    expect(
        [...document.querySelectorAll('ins')].map((d) => d.textContent),
    ).toContain(`${c.added} colour\ncolor`);
    expect(
        [...document.querySelectorAll('audio')].map(({ src }) => src),
    ).toEqual([
        'https://files.test/before.mp3?signature=old',
        'https://files.test/one.mp3?signature=m-1',
    ]);
});

it('jumps to a change, and from there to its place in the whole test', async () => {
    previous.mockResolvedValue({
        submission: version((test) => {
            test.title = 'Old title';
            test.sections[1].groups[0].questions[0].prompt.text = 'Hole';
        }),
        original: null,
    });
    await open();
    const place = 'Đọc · Bài đọc 1, câu 1';
    await click(
        [...document.querySelectorAll<HTMLElement>('nav button')].find(
            (b) => b.textContent === place,
        )!,
    );
    expect(document.activeElement!.getAttribute('role')).toBe('article');
    expect(document.activeElement!.textContent).toContain('Hole');
    await click(c.openAt.replace('{place}', place));
    expect(document.activeElement!.id).toBe('q-3');
    expect(document.querySelector('ins')).toBeNull();
    expect(button(messages.content.review.publish)).toBeDefined();
});

it('says that nothing changed', async () => {
    previous.mockResolvedValue({ submission: version(), original: null });
    await open();
    expect(text()).toContain('Không có gì thay đổi so với lần gửi 01/12');
    await click(c.whole);
    expect(text()).toContain('Which two?');
});

it('compares a new version with the original too', async () => {
    previous.mockResolvedValue({
        submission: version(),
        original: version((test) => (test.title = 'First edition')),
    });
    await open();
    expect(text()).toContain('Không có gì thay đổi');
    await click(c.original);
    expect(text()).toContain('1 chỗ khác so với đề gốc');
    expect(text()).toContain('First edition');
    // The reason belongs to the last submission.
    expect(text()).not.toContain(c.reason);
});

it('says when the last submission was never kept, and shows the test', async () => {
    previous.mockResolvedValue({ submission: null, original: null });
    await open();
    expect(text()).toContain(c.notKept);
    expect(text()).toContain('Which two?');
    history.mockResolvedValue([step('s-1', 'SUBMIT', 1)]);
    await screen.render(<TestReview key="2" id="test-2" />, {
        id: 'reviewer-1',
        permissions: ['content:review'],
    });
    expect(text()).not.toContain(c.notKept);
    expect(text()).toContain('Which two?');
});

it('does not compare a test that is already published', async () => {
    vi.mocked(api.getTest).mockResolvedValue({
        ...draft(),
        status: 'PUBLISHED',
    });
    await open();
    expect(previous).not.toHaveBeenCalled();
});
