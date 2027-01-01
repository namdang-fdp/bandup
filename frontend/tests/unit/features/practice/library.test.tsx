// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/practice/api/library';
import { Library } from '@/features/practice/components/library';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { button, click, setup, text } from '../../render';
import { clip } from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/practice/api/library');

const t = messages.practice.library;
const screen = setup();
const listClips = vi.mocked(api.listClips);
const answer = (...clips: api.Clip[]) =>
    listClips.mockResolvedValue({ data: clips, meta: { total: clips.length } });
const open = (address = '/listening') => {
    history.replaceState(null, '', address);
    return screen.render(<Library />);
};
const links = () =>
    [...document.querySelectorAll('[role=dialog] a')].map((link) =>
        link.getAttribute('href'),
    );
const card = () => document.querySelector<HTMLElement>('ul button')!;
/** Opens a filter and picks one of its choices. */
async function pick(filter: string, choice: string) {
    await click(
        document.querySelector<HTMLElement>(
            `[role=combobox][aria-label="${filter}"]`,
        )!,
    );
    await click(
        [...document.querySelectorAll<HTMLElement>('[role=option]')].find(
            ({ textContent }) => textContent === choice,
        )!,
    );
}

beforeEach(() => {
    vi.resetAllMocks();
    answer(clip('c-1'));
});

it('reads the filters of the address and keeps them for the way back', async () => {
    await open('/listening?topic=IDIOM&level=B1&page=2');
    expect(listClips).toHaveBeenLastCalledWith({
        source: undefined,
        topic: 'IDIOM',
        level: 'B1',
        page: 1,
        size: 24,
    });
    await click(card());
    expect(links()).toEqual([
        '/listening/c-1?topic=IDIOM&level=B1&page=2',
        '/listening/c-1?topic=IDIOM&level=B1&page=2&mode=shadowing',
    ]);
});

it('ignores filters it does not know, such as those of the old list', async () => {
    await open('/listening?exam=VSTEP&test=t-1&topic=NOPE&level=Z9');
    expect(listClips).not.toHaveBeenCalledWith(
        expect.objectContaining({ size: 24 }),
    );
    expect(text()).toContain(t.tabs.short);
});

it('drops topic and level for a test, which has neither', async () => {
    await open('/listening?topic=IDIOM&level=B1&page=2');
    await pick(t.kind, 'Đề IELTS');
    expect(location.search).toBe('?source=IELTS');
    expect(document.querySelectorAll('[role=combobox]')).toHaveLength(1);
    await pick(t.kind, t.topic.GRAMMAR);
    await pick(t.level, 'B2');
    expect(location.search).toBe('?topic=GRAMMAR&level=B2');
    await pick(t.kind, t.all);
    expect(location.search).toBe('?level=B2');
});

it('filters only by topics that have lessons', async () => {
    await open('/listening?topic=FILM&level=B1');
    expect(listClips).toHaveBeenLastCalledWith({
        level: 'B1',
        page: 0,
        size: 24,
    });
    await click(document.querySelector<HTMLElement>('[role=combobox]')!);
    expect(
        [...document.querySelectorAll('[role=option]')].map(
            (option) => option.textContent,
        ),
    ).toEqual([
        t.all,
        t.topic.IDIOM,
        t.topic.GRAMMAR,
        ...[
            'EDUCATION',
            'TECHNOLOGY',
            'HEALTH',
            'TRAVEL',
            'WORK',
            'SOCIETY',
            'CULTURE',
            'SCIENCE',
            'HISTORY',
            'NATURE',
        ].map(
            (code) =>
                messages.content.topic[
                    code as keyof typeof messages.content.topic
                ],
        ),
        'Đề VSTEP',
        'Đề IELTS',
    ]);
});

it('goes on with what was left half done, and shows a row for each kind', async () => {
    const half = clip('c-2', {
        title: 'Half done',
        dictationDone: 3,
        lastPractisedAt: '2026-12-30T01:00:00Z',
    });
    listClips.mockImplementation(async ({ practised, topic, source }) => {
        const data = practised
            ? [half]
            : topic === 'IDIOM'
              ? [clip('c-1')]
              : topic === 'NATURE'
                ? [clip('c-4', { source: 'IELTS', topic: 'NATURE' })]
                : source === 'IELTS'
                  ? [clip('c-3', { source: 'IELTS' })]
                  : [];
        return { data, meta: { total: data.length * 30 } };
    });
    await open();
    expect(text()).toContain(t.continue);
    expect(button(t.resumeDictation)!.getAttribute('href')).toBe(
        '/listening/c-2',
    );
    expect(text()).toContain('Chép chính tả: đã xong 3/12 câu');
    expect(
        [...document.querySelectorAll('section h2')].map((h) => h.textContent),
    ).toEqual([
        t.continue,
        t.topic.IDIOM,
        messages.content.topic.NATURE,
        'Đề IELTS',
    ]);
    expect(
        document.querySelector('a[href="/listening?topic=NATURE"]'),
    ).toBeTruthy();
    expect(text()).toContain('30 bài');
    expect(
        document.querySelector('a[href="/listening?topic=IDIOM"]'),
    ).toBeTruthy();
    await click(t.tabs.ielts);
    expect(location.search).toBe('?tab=ielts');
});

it('asks a newcomer how to practise the first lesson', async () => {
    await open();
    expect(text()).toContain(t.begin);
    await click(t.start);
    expect(links()).toEqual([
        '/listening/c-1',
        '/listening/c-1?mode=shadowing',
    ]);
});

it('shows a lesson with its length and my progress', async () => {
    answer(clip('c-1', { dictationDone: 3, durationMs: 60_400 }));
    await open();
    for (const part of ['B1', t.topic.IDIOM, 'A Clean Slate', '1:00', '3/12'])
        expect(text()).toContain(part);
    expect(text()).not.toContain(t.shadowing);
});

it('asks how to practise before it opens a clip', async () => {
    answer(clip('c-1', { shadowingDone: 2 }));
    await open('/listening?level=B1');
    expect(links()).toEqual([]);
    await click(card());
    const dialog = document.querySelector('[role=dialog]')!.textContent;
    for (const part of [t.choose, t.dictation, t.shadowing, '2/12'])
        expect(dialog).toContain(part);
    expect(dialog).not.toContain('0/12');
    expect(links()).toEqual([
        '/listening/c-1?level=B1',
        '/listening/c-1?level=B1&mode=shadowing',
    ]);
    expect(document.activeElement?.getAttribute('href')).toBe(
        '/listening/c-1?level=B1',
    );
    await click(t.close);
    expect(links()).toEqual([]);
});

it('shows shadowing only once there is a result', async () => {
    answer(clip('c-1', { shadowingDone: 2 }));
    await open();
    expect(text()).toContain(t.shadowing);
    expect(text()).toContain('2/12');
});

it('opens a part of a test that is not prepared and has no name', async () => {
    answer(
        clip('c-1', {
            source: 'VSTEP',
            title: null,
            testTitle: 'Ga tàu buổi sáng',
            partCode: 'LISTENING_PART_2',
            topic: null,
            level: null,
            mediaKind: 'AUDIO',
            durationMs: null,
            timed: false,
            sentenceCount: 0,
        }),
    );
    await open('/listening?page=2');
    expect(card().textContent).toContain('Ga tàu buổi sáng');
    expect(card().textContent).toContain('VSTEP · Phần 2');
    expect(text()).not.toContain('NaN');
    await click(card());
    expect(links()[0]).toBe('/listening/c-1?page=2');
});

it('tells the parts of one test apart', async () => {
    const part = (number: number) =>
        clip(`c-${number}`, {
            source: 'VSTEP',
            title: 'Announcements',
            testTitle: 'Đề số 1',
            partCode: `LISTENING_PART_${number}`,
            topic: null,
            level: null,
        });
    answer(part(1), part(2), part(9));
    await open('/listening?page=2');
    const cards = [...document.querySelectorAll('ul button')];
    expect(cards.map((one) => one.textContent)).toEqual([
        expect.stringContaining('Phần 1'),
        expect.stringContaining('Phần 2'),
        expect.stringContaining('Phần 9'),
    ]);
    const covers = cards.map((one) => one.querySelector('svg')!.innerHTML);
    expect(new Set(covers).size).toBe(3);
});

it('shows the picture of a lesson, and a drawing when it has none or it fails', async () => {
    answer(clip('c-1', { posterUrl: 'https://files.test/poster.png' }));
    await open('/listening?page=2');
    const picture = card().querySelector('img')!;
    expect(picture.getAttribute('src')).toBe('https://files.test/poster.png');
    await act(async () => {
        picture.dispatchEvent(new Event('error'));
    });
    expect(card().querySelector('img')).toBeNull();
    expect(card().querySelector('svg')).not.toBeNull();
});

it('tells an empty library from filters that match nothing', async () => {
    answer();
    await open('/listening?source=VSTEP');
    expect(text()).toContain(t.noMatch);
    await click(messages.content.list.clear);
    expect(location.search).toBe('');
    await screen.render(<Library key="cleared" />);
    expect(text()).toContain(t.emptyTitle);
});

it('says when the list cannot load and tries again', async () => {
    listClips.mockRejectedValueOnce(new ApiError(null, 'NETWORK_ERROR'));
    await open();
    expect(text()).toContain(messages.errors.NETWORK_ERROR);
    expect(text()).not.toContain(t.emptyTitle);
    await click(messages.content.retry);
    expect(text()).toContain('A Clean Slate');
    expect(button(messages.content.retry)).toBeUndefined();
});

it('offers no level for a subject, as parts of tests have none', async () => {
    await open('/listening?topic=NATURE&level=B1');
    expect(listClips).toHaveBeenLastCalledWith({
        topic: 'NATURE',
        page: 0,
        size: 24,
    });
    expect(document.querySelectorAll('[role=combobox]')).toHaveLength(1);
});
