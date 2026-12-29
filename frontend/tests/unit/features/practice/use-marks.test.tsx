// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/practice/api/attempts';
import { useMarks } from '@/features/practice/hooks/use-marks';
import { pendingAnswers } from '@/features/practice/utils/pending-answers';
import { noMarks } from '@/features/practice/utils/reader';
import { ApiError } from '@/lib/api/errors';
import { settle, setup } from '../../render';

vi.mock('@/features/practice/api/attempts');

const screen = setup();
const read = vi.mocked(api.getMarks);
const save = vi.mocked(api.saveMarks);
const key = 'bandup.marks.u-1.a-1.s-1';
const saved = (revision: number, scratch = '') => ({
    ...noMarks,
    sectionId: 's-1',
    revision,
    scratch,
});
let marks: ReturnType<typeof useMarks>;
function Pad() {
    // eslint-disable-next-line react-hooks/globals -- how the test gets at the hook
    marks = useMarks('a-1', true);
    return <p>{marks.of('s-1').scratch}</p>;
}
const open = (id = 'u-1') => screen.render(<Pad key={id} />, { id });
const write = (scratch: string) =>
    act(async () => marks.change('s-1', (now) => ({ ...now, scratch })));
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const shown = () => document.querySelector('p')?.textContent;
const sent = () => save.mock.calls.map(([, , body]) => body);

beforeEach(() => {
    vi.useFakeTimers();
    vi.resetAllMocks();
    localStorage.clear();
    read.mockResolvedValue([saved(3, 'cũ')]);
    save.mockImplementation(async (_, sectionId, { revision, ...body }) => ({
        ...noMarks,
        ...(body as object),
        sectionId,
        revision: revision + 1,
    }));
});
afterEach(() => vi.useRealTimers());

it('saves a second after the last change', async () => {
    await open();
    expect(shown()).toBe('cũ');
    await write('mới');
    expect(shown()).toBe('mới');
    await wait(900);
    await write('mới hơn');
    await wait(900);
    expect(save).not.toHaveBeenCalled();
    await wait(100);
    expect(sent()).toEqual([{ ...noMarks, revision: 3, scratch: 'mới hơn' }]);
    expect(localStorage.getItem(key)).toBeNull();
    expect(shown()).toBe('mới hơn');
    await write('nữa');
    await wait(1000);
    expect(sent()[1]).toMatchObject({ revision: 4 });
});

it('saves when the page is hidden or left', async () => {
    await open();
    await write('một');
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    await act(async () =>
        document.dispatchEvent(new Event('visibilitychange')),
    );
    await settle();
    expect(save).toHaveBeenCalledTimes(1);
    await write('hai');
    await screen.render(null);
    expect(sent()[1]).toMatchObject({ scratch: 'hai' });
});

it('puts its changes on top of newer marks and sends again', async () => {
    await open();
    await write('cũ, thêm');
    save.mockRejectedValueOnce(
        new ApiError(409, 'MARKS_CHANGED', {
            ...saved(8, 'máy khác'),
            struck: { q: ['A'] },
        }),
    );
    await wait(1000);
    expect(sent()[1]).toEqual({
        ...noMarks,
        revision: 8,
        scratch: 'máy khác\ncũ, thêm',
        struck: { q: ['A'] },
    });
    expect(shown()).toBe('máy khác\ncũ, thêm');
});

it('keeps marks while offline and sends them later', async () => {
    await open();
    save.mockRejectedValue(new ApiError(null, 'NETWORK_ERROR'));
    await write('giữ lại');
    await wait(1000);
    expect(localStorage.getItem(key)).toContain('giữ lại');
    expect(shown()).toBe('giữ lại');
    save.mockResolvedValue(saved(4, 'giữ lại'));
    await act(async () => window.dispatchEvent(new Event('online')));
    await settle();
    expect(save).toHaveBeenCalledTimes(2);
    expect(localStorage.getItem(key)).toBeNull();
});

it('tries again by itself, and in the next visit', async () => {
    await open();
    save.mockRejectedValue(new ApiError(503, 'SERVICE_UNAVAILABLE'));
    await write('giữ lại');
    await wait(1000);
    await wait(15_000);
    expect(save).toHaveBeenCalledTimes(2);
    await screen.render(null);
    save.mockClear();
    await open();
    expect(sent()[0]).toMatchObject({ scratch: 'giữ lại', revision: 3 });
});

it('gives up what nobody takes any more', async () => {
    await open();
    save.mockRejectedValue(new ApiError(409, 'EXAM_PART_CLOSED'));
    await write('muộn');
    await wait(60_000);
    expect(save).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(key)).toBeNull();
});

it('does not repeat what the server refused', async () => {
    await open();
    save.mockRejectedValue(new ApiError(400, 'INVALID_REQUEST'));
    await write('sai');
    await wait(60_000);
    expect(save).toHaveBeenCalledTimes(1);
});

it('works when the marks cannot be read', async () => {
    read.mockRejectedValue(new ApiError(500, 'UNKNOWN'));
    await open();
    await write('vẫn ghi');
    expect(shown()).toBe('vẫn ghi');
    await wait(1000);
    expect(sent()[0]).toMatchObject({ revision: 0, scratch: 'vẫn ghi' });
});

it('waits two seconds at most before handing in', async () => {
    await open();
    await write('chậm');
    save.mockReturnValue(new Promise(() => {}));
    let done = false;
    void marks.flush().then(() => (done = true));
    await wait(1900);
    expect(done).toBe(false);
    await wait(100);
    expect(done).toBe(true);
});

it('hands in when the marks are refused', async () => {
    await open();
    await write('hỏng');
    save.mockRejectedValue(new ApiError(500, 'UNKNOWN'));
    await expect(marks.flush()).resolves.toBeUndefined();
});

it('shows nobody else what is kept in this browser', async () => {
    save.mockRejectedValue(new ApiError(null, 'NETWORK_ERROR'));
    await open();
    await write('của mình');
    await screen.render(null);
    save.mockClear();
    read.mockResolvedValue([]);
    await open('u-2');
    expect(shown()).toBe('');
    expect(sent()).toEqual([]);
});

it('makes room for answers when the browser is full', async () => {
    save.mockRejectedValue(new ApiError(null, 'NETWORK_ERROR'));
    await open();
    await write('nháp');
    const real = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (
        this: Storage,
        name,
        value,
    ) {
        if (localStorage.getItem(key)) throw new DOMException('full');
        real.call(this, name, value);
    });
    const answers = pendingAnswers('u-1', 'a-1');
    answers.write('q-1', { choices: ['A'], text: '', markedForReview: false });
    expect(answers.durable).toBe(true);
    expect(localStorage.getItem(key)).toBeNull();
    vi.restoreAllMocks();
});
