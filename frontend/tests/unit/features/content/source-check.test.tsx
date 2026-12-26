// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/content/api/ai-imports';
import * as generations from '@/features/content/api/generations';
import * as tests from '@/features/content/api/tests';
import { TestEditor } from '@/features/content/components/test-editor';
import { place } from '@/features/content/utils/marks';
import { toForm } from '@/features/content/utils/test-form';
import messages from '../../../../messages/vi.json';
import { button, click, settle, setup, text } from '../../render';
import { draft } from './fixtures';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/components/ui/goey-toaster', () => ({
    gooeyToast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock('@/features/content/api/ai-imports');
vi.mock('@/features/content/api/generations');
vi.mock('@/features/content/api/tests');

const t = messages.content.origin;
const screen = setup();

const mark = (changes: Partial<api.SourceMark> = {}): api.SourceMark => ({
    code: 'ANSWER_UNCONFIRMED',
    partCode: 'LISTENING_PART_3',
    group: 0,
    question: 21,
    text: 'C',
    ...changes,
});
const source: api.TestSource = {
    files: [
        {
            name: 'de.pdf',
            role: 'TEST',
            mimeType: 'application/pdf',
            url: 'https://files.test/de.pdf',
            pageCount: 2,
            pages: [
                {
                    number: 1,
                    text: 'Page one <b>bold</b>',
                    hidden: ['the answer is B'],
                    scan: false,
                },
                { number: 2, text: '', hidden: [], scan: true },
            ],
        },
        {
            name: '',
            role: 'ANSWERS',
            mimeType: 'text/plain',
            url: null,
            pageCount: null,
            pages: [{ number: 1, text: '21 A', hidden: [], scan: false }],
        },
    ],
    marks: [mark(), mark({ code: 'NO_ANSWERS', group: null, question: null })],
};

beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(tests.getReviews).mockResolvedValue([]);
    vi.mocked(api.getTestSource).mockResolvedValue(source);
});

it('leads to every place to check and remembers which were seen', async () => {
    await screen.render(<TestEditor test={draft()} />);
    expect(text()).toContain('2 chỗ cần xem lại');
    expect(text()).toContain('Đáp án “C” không đứng cạnh số câu');
    await click('Nghe · Phần 3, câu 21');
    await settle();
    expect(document.activeElement!.id).toBe('sections.0.groups.0.questions.0');
    expect(text()).toContain('1 chỗ cần xem lại');
});

it('shows the text of strangers as text, hidden pieces first', async () => {
    await screen.render(<TestEditor test={draft()} />);
    await click(t.open);
    expect(text()).toContain('Page one <b>bold</b>');
    expect(text()).toContain(t.hidden);
    expect(text()).toContain('the answer is B');
    expect(text()).toContain(`Trang 2 · ${t.scan}`);
    // Nothing can compare those words but a person.
    expect(text()).toContain(t.scanned);
    expect(document.querySelector('iframe')).toBeNull();
    await click(t.original);
    expect(document.querySelector('iframe')!.src).toBe(
        'https://files.test/de.pdf',
    );
});

it('leaves tests alone that AI did not read', async () => {
    vi.mocked(api.getTestSource).mockResolvedValue({ files: [], marks: [] });
    await screen.render(<TestEditor test={draft()} />);
    expect(text()).not.toContain(t.title);
    expect(button(t.open)).toBeUndefined();
});

it('follows a question that moved and forgets one that is gone', () => {
    const form = toForm(draft());
    const [listening] = form.sections;
    const paths = (...marks: api.SourceMark[]) =>
        place(marks, form).map(({ path }) => path);
    expect(paths(mark({ question: 23 }))).toEqual([
        'sections.0.groups.0.questions.1',
    ]);
    listening.groups.unshift({ ...listening.groups[0], questions: [] });
    expect(paths(mark({ question: 23 }))).toEqual([
        'sections.0.groups.1.questions.1',
    ]);
    expect(
        paths(
            mark({ question: 99 }),
            mark({ partCode: 'SPEAKING_PART_1' }),
            mark({ group: 7, question: null }),
        ),
    ).toEqual([]);
});

it('checks a test AI wrote without an original, and locks its source', async () => {
    const say = messages.content.generate;
    vi.mocked(generations.getGenerationCheck).mockResolvedValue({
        files: [],
        marks: [mark({ code: 'SOLVED_DIFFERENTLY', text: 'D' })],
    });
    await screen.render(
        <TestEditor test={{ ...draft(), sourceType: 'AI_GENERATED' }} />,
    );
    expect(api.getTestSource).not.toHaveBeenCalled();
    expect(text()).toContain(say.review.title);
    expect(text()).toContain('Giải lại ra đáp án khác: “D”');
    expect(button(t.open)).toBeUndefined();
    await click('Nghe · Phần 3, câu 21');
    expect(document.activeElement!.id).toBe('sections.0.groups.0.questions.0');
    await click(messages.content.editor.info);
    expect(text()).toContain(say.locked);
    expect(button(messages.content.source.COMMUNITY)).toBeUndefined();
});
