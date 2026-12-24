// @vitest-environment jsdom
import { act } from 'react';
import { useForm, type UseFormReturn } from 'react-hook-form';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/content/api/tests';
import { useAutosave } from '@/features/content/hooks/use-autosave';
import { toForm, type TestForm } from '@/features/content/utils/test-form';
import { ApiError } from '@/lib/api/errors';
import { draft, media } from './fixtures';
import { setup } from '../../render';

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('@/components/ui/goey-toaster', () => ({ gooeyToast: toast }));
vi.mock('@/features/content/api/tests');

const screen = setup();
let form: UseFormReturn<TestForm>;
let autosave: ReturnType<typeof useAutosave>;
function Editor() {
    const own = useForm<TestForm>({ defaultValues: toForm(draft()) });
    const saver = useAutosave(own, draft());
    // eslint-disable-next-line react-hooks/globals -- the test drives the hook from outside
    [form, autosave] = [own, saver];
    return null;
}

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const type = (title: string) => act(async () => form.setValue('title', title));
const save = vi.mocked(api.saveTest);
const sent = (call: number) => save.mock.calls[call];
/** What the server answers to a save: new ids for every file, and the next version. */
const saved = (version: number) => {
    const test = { ...draft(), editVersion: version };
    test.sections[0].media = [media(`m-1-v${version}`, 'one.mp3')];
    return test;
};

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    save.mockImplementation(async (_id, version) => saved(version + 1));
});
afterEach(() => vi.useRealTimers());

it('saves once, 2 seconds after the last key', async () => {
    await screen.render(<Editor />);
    for (const title of ['A', 'Ab', 'Abc']) {
        await type(title);
        await wait(1500);
    }
    expect(save).not.toHaveBeenCalled();
    expect(autosave.state).toBe('dirty');
    await wait(500);
    expect(save).toHaveBeenCalledTimes(1);
    expect(sent(0)).toEqual([
        'test-1',
        3,
        expect.objectContaining({ title: 'Abc' }),
    ]);
    expect(autosave.state).toBe('saved');
    expect(autosave.savedAt).toBeInstanceOf(Date);
    // Taking over the new file ids is not a change of the author.
    await wait(10_000);
    expect(save).toHaveBeenCalledTimes(1);
});

it('keeps what is typed during a save, and sends it next with the new version', async () => {
    let answer: (test: api.TestDraft) => void = () => {};
    save.mockImplementationOnce(() => new Promise((done) => (answer = done)));
    await screen.render(<Editor />);
    await type('First');
    await wait(2000);
    expect(autosave.state).toBe('saving');
    await type('Second');
    await wait(5000);
    expect(save).toHaveBeenCalledTimes(1);
    await act(async () => answer(saved(4)));
    expect(form.getValues('title')).toBe('Second');
    expect(autosave.state).toBe('dirty');
    await wait(2000);
    expect(sent(1)[1]).toBe(4);
    expect(sent(1)[2].title).toBe('Second');
});

it('names new files by id after they are saved', async () => {
    await screen.render(<Editor />);
    await act(async () =>
        form.setValue('sections.0.media', [
            { localId: 'x', kind: 'AUDIO', uploadKey: 'tmp/1', url: 'blob:1' },
        ]),
    );
    await wait(2000);
    expect(sent(0)[2].sections![0].media).toEqual([
        { kind: 'AUDIO', uploadKey: 'tmp/1' },
    ]);
    await type('Again');
    await wait(2000);
    expect(sent(1)[2].sections![0].media).toEqual([
        { kind: 'AUDIO', id: 'm-1-v4' },
    ]);
});

it('keeps the text when a save fails, and saves again on request only', async () => {
    save.mockRejectedValueOnce(new ApiError(503, 'SERVICE_UNAVAILABLE'));
    await screen.render(<Editor />);
    await type('Kept');
    await wait(60_000);
    expect(save).toHaveBeenCalledTimes(1);
    expect(autosave.state).toBe('failed');
    expect(autosave.error).toMatchObject({ code: 'SERVICE_UNAVAILABLE' });
    expect(form.getValues('title')).toBe('Kept');
    await act(async () => expect(await autosave.flush()).toEqual([]));
    expect(sent(1)[2].title).toBe('Kept');
    expect(autosave.state).toBe('saved');
});

it('stops when another tab saved, until the author takes that version', async () => {
    save.mockRejectedValueOnce(new ApiError(409, 'TEST_CHANGED'));
    vi.mocked(api.getTest).mockResolvedValue({
        ...saved(9),
        title: 'Theirs',
    });
    await screen.render(<Editor />);
    await type('Mine');
    await wait(2000);
    expect(autosave.state).toBe('conflict');
    await type('Mine too');
    await wait(5000);
    expect(save).toHaveBeenCalledTimes(1);
    await act(async () => expect(await autosave.flush()).toBeNull());
    await act(() => autosave.takeLatest());
    expect(form.getValues('title')).toBe('Theirs');
    expect(autosave.state).toBe('saved');
    await wait(5000);
    expect(save).toHaveBeenCalledTimes(1);
    await type('Next');
    await wait(2000);
    expect(sent(1)[1]).toBe(9);
});

it('puts this tab on top of the other one, with its text and audio', async () => {
    // The answer to the first save was lost, so the server is one version ahead.
    save.mockRejectedValueOnce(new ApiError(null, 'NETWORK_ERROR'));
    save.mockRejectedValueOnce(new ApiError(409, 'TEST_CHANGED'));
    vi.mocked(api.getTest).mockResolvedValue(saved(4));
    await screen.render(<Editor />);
    await type('Mine');
    await wait(2000);
    await act(() => autosave.flush());
    expect(autosave.state).toBe('conflict');
    await act(() => autosave.keepMine());
    expect(sent(2)[1]).toBe(4);
    expect(sent(2)[2].title).toBe('Mine');
    expect(sent(2)[2].sections![0].media).toEqual([
        { kind: 'AUDIO', id: 'm-1-v4' },
    ]);
    expect(autosave.state).toBe('saved');
});

it.each([
    [409, 'TEST_NOT_EDITABLE'],
    [404, 'NOT_FOUND'],
])('sends nothing more after %i %s', async (status, code) => {
    save.mockRejectedValueOnce(new ApiError(status, code));
    await screen.render(<Editor />);
    await type('Late');
    await wait(2000);
    expect(autosave.state).toBe('closed');
    await type('Later');
    await wait(5000);
    await act(async () => expect(await autosave.flush()).toBeNull());
    expect(save).toHaveBeenCalledTimes(1);
});

it('sends the last good title while the title is empty', async () => {
    await screen.render(<Editor />);
    await type('Good');
    await wait(2000);
    save.mockImplementation(async (_id, version, body) => ({
        ...saved(version + 1),
        title: body.title!,
    }));
    await type('Better');
    await wait(2000);
    await type('  ');
    await wait(2000);
    expect(sent(2)[2].title).toBe('Better');
    expect(form.getValues('title')).toBe('  ');
});

it('holds the tab open while something is unsaved', async () => {
    const leave = () => {
        const event = new Event('beforeunload', { cancelable: true });
        window.dispatchEvent(event);
        return event.defaultPrevented;
    };
    await screen.render(<Editor />);
    expect(leave()).toBe(false);
    await type('New');
    expect(leave()).toBe(true);
    await wait(2000);
    expect(leave()).toBe(false);
});

it('saves the rest when the author opens another page, or says it could not', async () => {
    await screen.render(<Editor />);
    await type('Last words');
    await screen.render(null);
    await wait(0);
    expect(sent(0)[2].title).toBe('Last words');
    expect(toast.error).not.toHaveBeenCalled();

    save.mockRejectedValue(new ApiError(503, 'SERVICE_UNAVAILABLE'));
    await screen.render(<Editor />);
    await type('Lost');
    await screen.render(null);
    await wait(0);
    expect(toast.error).toHaveBeenCalled();
});
