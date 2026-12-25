// @vitest-environment jsdom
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
const links = () => [...document.querySelectorAll('a')];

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
    expect(links()[0].getAttribute('href')).toBe(
        '/listening/c-1?topic=IDIOM&level=B1&page=2',
    );
});

it('ignores filters it does not know, such as those of the old list', async () => {
    await open('/listening?exam=VSTEP&test=t-1&topic=NOPE&level=Z9');
    expect(listClips).toHaveBeenLastCalledWith({ page: 0, size: 24 });
});

it('drops topic and level for a test, which has neither', async () => {
    await open('/listening?topic=IDIOM&level=B1&page=2');
    await click('Đề IELTS');
    expect(location.search).toBe('?source=IELTS');
    await click('B2');
    expect(location.search).toBe('?level=B2');
    await click(t.topic.FILM);
    expect(location.search).toBe('?level=B2&topic=FILM');
    await click(t.all);
    expect(location.search).toBe('?level=B2');
});

it('shows a lesson with its length and my progress', async () => {
    answer(clip('c-1', { dictationDone: 3, durationMs: 60_400 }));
    await open();
    const card = links()[0].textContent;
    for (const part of ['B1', t.topic.IDIOM, 'A Clean Slate', '1:00', '3/12'])
        expect(card).toContain(part);
    expect(card).not.toContain(t.shadowing);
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
    await open();
    expect(links()[0].getAttribute('href')).toBe('/listening/c-1');
    expect(text()).toContain('VSTEP · Ga tàu buổi sáng');
    expect(text()).toContain('Nghe · Phần 2');
    expect(text()).not.toContain('NaN');
});

it('tells an empty library from filters that match nothing', async () => {
    answer();
    await open('/listening?source=VSTEP');
    expect(text()).toContain(t.noMatch);
    await click(messages.content.list.clear);
    expect(location.search).toBe('');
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
