// @vitest-environment jsdom
import axios from 'axios';
import { act } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/content/api/lessons';
import { ReadingContext } from '@/components/reading';
import { LessonEditor } from '@/features/content/components/lesson-editor';
import { Lessons } from '@/features/content/components/lessons';
import { NewLesson } from '@/features/content/components/new-lesson';
import { longSentences } from '@/features/content/utils/long-sentences';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { router } from '../../navigation';
import {
    attach,
    button,
    click,
    settle,
    setup,
    text,
    write,
} from '../../render';

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/components/ui/goey-toaster', () => ({ gooeyToast: toast }));
vi.mock('@/features/content/api/lessons');
vi.mock('axios', { spy: true });

const t = messages.content.lessons;
const screen = setup();
const lesson = (changes: Partial<api.Lesson> = {}): api.Lesson => ({
    id: 'l-1',
    title: 'A Clean Slate',
    topic: 'IDIOM',
    level: 'B1',
    sourceName: 'VOA Learning English',
    sourceUrl: 'https://learningenglish.voanews.com/a/7907558.html',
    mediaKind: 'VIDEO',
    mediaUrl: '/one.mp4',
    posterUrl: null,
    burnedInCaptions: true,
    transcript: 'In a classroom, you start again.',
    transcriptStatus: 'IDLE',
    status: 'DRAFT',
    reviewRevision: null,
    createdAt: '2026-12-25T03:00:00Z',
    publishedAt: null,
    ...changes,
});
const reviewer = { permissions: ['content:review', 'content:publish'] };
const open = (one: api.Lesson, permissions = reviewer.permissions) => {
    vi.mocked(api.getLesson).mockResolvedValue(one);
    return screen.render(<LessonEditor id="l-1" />, { permissions });
};
const transcript = () => document.querySelector('textarea')!;
/** The button that answers the open question. */
const answer = async (name: string) =>
    click(
        [
            ...document.querySelectorAll<HTMLElement>(
                '[role=alertdialog] button',
            ),
        ].find((one) => one.textContent === name)!,
    );

beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(api.updateLesson).mockImplementation(async (_, body) =>
        lesson(body),
    );
});

it('lists drafts first and keeps the status in the address', async () => {
    vi.mocked(api.listLessons).mockResolvedValue({
        data: [lesson({ transcriptStatus: 'FAILED' })],
        meta: { total: 1 },
    });
    await screen.render(<Lessons />, reviewer);
    expect(api.listLessons).toHaveBeenLastCalledWith({
        status: 'DRAFT',
        page: 0,
        size: 20,
    });
    expect(text()).toContain(t.transcriptStatus.FAILED);
    expect(button('A Clean Slate')!.getAttribute('href')).toBe(
        '/admin/lessons/l-1',
    );
    await click(t.status.PUBLISHED);
    expect(location.search).toBe('?status=PUBLISHED');
});

const file = (name: string, size = 10) => {
    const made = new File(['x'], name);
    Object.defineProperty(made, 'size', { value: size });
    return made;
};
const inputs = () =>
    document.querySelectorAll<HTMLInputElement>('input[type=file]');

it.each([
    ['a.mp4', 101 * 2 ** 20, 0, t.file.media.size],
    ['a.mp3', 51 * 2 ** 20, 0, t.file.media.size],
    ['a.png', 10, 0, t.file.media.type],
    ['a.mp4', 10, 1, t.file.poster.type],
])('refuses %s of %d bytes before asking', async (name, size, slot, why) => {
    await screen.render(<NewLesson />, reviewer);
    await attach(inputs()[slot], file(name, size));
    expect(text()).toContain(why);
    expect(api.createLessonUpload).not.toHaveBeenCalled();
});

it('adds a recording with what its file is, and opens it', async () => {
    vi.mocked(api.createLessonUpload).mockImplementation(async (kind) => ({
        key: `tmp/${kind}`,
        url: 'https://files.test',
        fields: {},
        expiresAt: '',
    }));
    vi.mocked(axios.post).mockResolvedValue({});
    vi.mocked(api.createLesson).mockResolvedValue(lesson());
    await screen.render(<NewLesson />, reviewer);
    expect(button(t.create)!.hasAttribute('disabled')).toBe(true);
    await attach(inputs()[0], file('talk.mp3'));
    expect(api.createLessonUpload).toHaveBeenCalledWith('AUDIO', 'audio/mpeg');
    // Sound has no captions.
    expect(text()).not.toContain(t.field.burnedInCaptions);

    await click(t.create);
    expect(api.createLesson).not.toHaveBeenCalled();
    expect(text()).toContain(t.invalid.sourceUrl);

    const [title, name, url] = document.querySelectorAll<HTMLInputElement>(
        'input[type=text], input[type=url]',
    );
    await write(title, ' Start Fresh ');
    await write(name, 'VOA Learning English');
    await write(url, 'https://example.org/a');
    await click(t.create);
    expect(vi.mocked(api.createLesson).mock.calls[0][0]).toEqual({
        title: 'Start Fresh',
        topic: 'IDIOM',
        level: 'B1',
        sourceName: 'VOA Learning English',
        sourceUrl: 'https://example.org/a',
        burnedInCaptions: false,
        transcript: '',
        mediaKind: 'AUDIO',
        mediaUploadKey: 'tmp/AUDIO',
        posterUploadKey: null,
    });
    expect(router.replace).toHaveBeenCalledWith('/admin/lessons/l-1');
});

it('asks before the machine replaces a transcript, and saves the rest first', async () => {
    vi.mocked(api.draftTranscript).mockResolvedValue(
        lesson({ title: 'Clean', transcriptStatus: 'DRAFTING' }),
    );
    await open(lesson());
    await write(
        document.querySelector<HTMLInputElement>('input[type=text]')!,
        'Clean',
    );
    await click(t.draft);
    expect(api.draftTranscript).not.toHaveBeenCalled();
    await answer(t.draft);
    expect(vi.mocked(api.updateLesson).mock.calls[0][1].title).toBe('Clean');
    expect(api.draftTranscript).toHaveBeenCalledWith('l-1');
    expect(text()).toContain(t.drafting);
    expect(document.querySelector('fieldset')!.disabled).toBe(true);
    expect(button(t.publish)).toBeUndefined();
});

it('goes back to the button when a question is not answered', async () => {
    await open(lesson());
    button(t.publish)!.focus();
    await click(t.publish);
    await answer(messages.content.cancel);
    await vi.waitFor(() =>
        expect(document.activeElement).toBe(button(t.publish)),
    );
});

it('keeps the place of a keyboard after saving', async () => {
    await open(lesson());
    await write(transcript(), 'Typed by hand.');
    button(t.save)!.focus();
    await click(t.save);
    expect(document.activeElement).toBe(document.querySelector('form'));
});

it('does not ask when there is nothing to lose', async () => {
    vi.mocked(api.draftTranscript).mockRejectedValue(
        new ApiError(503, 'DRAFTING_UNAVAILABLE'),
    );
    await open(lesson({ transcript: '' }));
    await click(t.draft);
    expect(document.querySelector('[role=alertdialog]')).toBeNull();
    expect(text()).toContain(messages.errors.DRAFTING_UNAVAILABLE);
});

it('waits for the machine, then shows what it wrote', async () => {
    vi.useFakeTimers();
    try {
        await open(lesson({ transcript: '', transcriptStatus: 'DRAFTING' }));
        expect(transcript().value).toBe('');
        vi.mocked(api.getLesson).mockResolvedValue(
            lesson({ transcript: 'Written by a machine.' }),
        );
        await act(async () => vi.advanceTimersByTimeAsync(3010));
        await settle();
        expect(transcript().value).toBe('Written by a machine.');
        const calls = vi.mocked(api.getLesson).mock.calls.length;
        await act(async () => vi.advanceTimersByTimeAsync(10_000));
        expect(api.getLesson).toHaveBeenCalledTimes(calls);
    } finally {
        vi.useRealTimers();
    }
});

it('keeps what is typed when the recording needs another link', async () => {
    await open(lesson());
    await write(transcript(), 'Typed by hand.');
    vi.mocked(api.getLesson).mockResolvedValue(lesson({ mediaUrl: '/2.mp4' }));
    document.querySelector('video')!.dispatchEvent(new Event('error'));
    await settle();
    expect(document.querySelector('video')!.src).toContain('/2.mp4');
    expect(transcript().value).toBe('Typed by hand.');
});

it('publishes the typed text after saying what it does to results', async () => {
    vi.mocked(api.publishLesson).mockResolvedValue(
        lesson({ status: 'PUBLISHED' }),
    );
    await open(lesson({ status: 'ARCHIVED', publishedAt: '2026-12-24' }));
    await write(transcript(), `${'word '.repeat(301)}. Short.`);
    await click(t.publish);
    const dialog = document.querySelector('[role=alertdialog]')!;
    expect(dialog.textContent).toContain(t.resultsAgain);
    expect(dialog.textContent).toContain('301 từ');
    expect(api.publishLesson).not.toHaveBeenCalled();
    await answer(t.publish);
    expect(api.updateLesson).toHaveBeenCalledTimes(1);
    expect(api.publishLesson).toHaveBeenCalledWith('l-1', null);
    expect(toast.success).toHaveBeenCalledWith(
        t.toast.published.title,
        t.toast.published.text,
    );
    expect(text()).toContain(t.locked);
});

it.each(['LESSON_INCOMPLETE', 'LESSON_DRAFTING', 'LESSON_PUBLISHED'] as const)(
    'explains %s and reads the lesson again',
    async (code) => {
        vi.mocked(api.publishLesson).mockRejectedValue(new ApiError(409, code));
        await open(lesson());
        await click(t.publish);
        await answer(t.publish);
        expect(text()).toContain(messages.errors[code]);
        expect(api.getLesson).toHaveBeenCalledTimes(2);
    },
);

it('takes a published lesson down, which opens it for changes', async () => {
    vi.mocked(api.archiveLesson).mockResolvedValue(
        lesson({ status: 'ARCHIVED' }),
    );
    await open(lesson({ status: 'PUBLISHED' }));
    expect(document.querySelector('fieldset')!.disabled).toBe(true);
    await click(t.archive);
    await answer(t.archive);
    expect(api.archiveLesson).toHaveBeenCalledWith('l-1');
    expect(document.querySelector('fieldset')!.disabled).toBe(false);
});

it('leaves publishing to those who may', async () => {
    await open(lesson(), ['content:review']);
    expect(button(t.publish)).toBeUndefined();
    expect(button(t.save)).toBeDefined();
});

it('counts words the way learners write them', () => {
    const words = (count: number) => 'well-known '.repeat(count / 2);
    expect(longSentences(`${words(300)}.\n${words(300)}.`)).toEqual([]);
    // A sentence starts with a capital letter, here as in Spring.
    expect(longSentences(`Hi there. A ${words(300)} – .`)).toEqual([
        { start: expect.stringMatching(/^A well-known/), words: 301 },
    ]);
});

it('publishes only the version that is in the form', async () => {
    vi.mocked(api.publishLesson).mockRejectedValue(
        new ApiError(409, 'LESSON_CHANGED'),
    );
    await open(lesson({ reviewRevision: 'r-1' }));
    vi.mocked(api.getLesson).mockResolvedValue(
        lesson({ reviewRevision: 'r-2', transcript: 'Edited by another.' }),
    );
    await click(t.publish);
    await answer(t.publish);
    expect(api.publishLesson).toHaveBeenLastCalledWith('l-1', 'r-1');
    expect(text()).toContain(messages.errors.LESSON_CHANGED);
    await settle();
    expect(transcript().value).toBe('Edited by another.');
    await answer(t.publish);
    expect(api.publishLesson).toHaveBeenLastCalledWith('l-1', 'r-2');
});

it('keeps typed text, and publishes what saving it gave', async () => {
    const onRead = vi.fn();
    vi.mocked(api.getLesson).mockResolvedValue(
        lesson({ reviewRevision: 'r-1' }),
    );
    await screen.render(
        <ReadingContext
            value={{
                back: { href: '/p', text: 'Về lô' },
                onward: '/p',
                bar: null,
                onRead,
            }}
        >
            <LessonEditor id="l-1" />
        </ReadingContext>,
        reviewer,
    );
    await write(transcript(), 'Typed by hand.');
    vi.mocked(api.getLesson).mockResolvedValue(
        lesson({ reviewRevision: 'r-2', transcript: 'Edited by another.' }),
    );
    document.querySelector('video')!.dispatchEvent(new Event('error'));
    await settle();
    expect(transcript().value).toBe('Typed by hand.');
    expect(document.querySelector('form[data-unsaved]')).not.toBeNull();
    expect(onRead.mock.calls).toEqual([['r-1']]);
    vi.mocked(api.updateLesson).mockImplementation(async (_, body) =>
        lesson({ ...body, reviewRevision: 'r-3' }),
    );
    vi.mocked(api.publishLesson).mockResolvedValue(
        lesson({ status: 'PUBLISHED' }),
    );
    await click(t.publish);
    await answer(t.publish);
    expect(api.publishLesson).toHaveBeenCalledWith('l-1', 'r-3');
});

it('tells a package which version of a lesson was read', async () => {
    const onRead = vi.fn();
    vi.mocked(api.getLesson).mockResolvedValue(
        lesson({ reviewRevision: 'r-1' }),
    );
    await screen.render(
        <ReadingContext
            value={{
                back: { href: '/admin/intake/p-1', text: 'Về lô' },
                onward: '/admin/intake/p-1',
                bar: <p>Máy thấy</p>,
                onRead,
            }}
        >
            <LessonEditor id="l-1" />
        </ReadingContext>,
        reviewer,
    );
    expect(onRead.mock.calls).toEqual([['r-1']]);
    expect(text()).toContain('Máy thấy');
    expect(button('Về lô')!.getAttribute('href')).toBe('/admin/intake/p-1');
});
