// @vitest-environment jsdom
import axios from 'axios';
import { act } from 'react';
import { FormProvider, useForm, type UseFormReturn } from 'react-hook-form';
import { beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/content/api/tests';
import { MediaField } from '@/features/content/components/media-field';
import { EditorContext } from '@/features/content/hooks/use-editor';
import { mediaType } from '@/features/content/hooks/use-upload';
import { toForm, type TestForm } from '@/features/content/utils/test-form';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { draft } from './fixtures';
import { attach, click, settle, setup, text } from '../../render';

vi.mock('@/features/content/api/tests');
vi.mock('axios', { spy: true });

const file = (name: string, type: string, size = 10) => {
    const made = new File(['x'], name, { type });
    Object.defineProperty(made, 'size', { value: size });
    return made;
};
const screen = setup();
const hold = vi.fn(() => () => {});
let form: UseFormReturn<TestForm>;
function Field({
    kind = 'AUDIO',
    error = null,
}: {
    kind?: api.MediaKind;
    error?: unknown;
}) {
    const own = useForm<TestForm>({ defaultValues: toForm(draft()) });
    // eslint-disable-next-line react-hooks/globals -- the test reads the form from outside
    form = own;
    return (
        <FormProvider {...own}>
            <EditorContext
                value={{
                    test: draft(),
                    problems: [],
                    error,
                    reveal() {},
                    renumber() {},
                    confirm() {},
                    hold,
                }}
            >
                <MediaField
                    name="sections.0.media"
                    kind={kind}
                    label="Audio phần 3"
                />
            </EditorContext>
        </FormProvider>
    );
}
const input = () =>
    document.querySelector<HTMLInputElement>('input[type=file]')!;
const post = vi.mocked(axios.post);

beforeEach(() => {
    vi.resetAllMocks();
    hold.mockReturnValue(() => {});
    URL.createObjectURL = () => 'blob:new';
    vi.mocked(api.createUpload).mockResolvedValue({
        key: 'tmp/1',
        url: 'https://files.test/bucket',
        fields: { key: 'tmp/1', policy: 'p', 'Content-Type': 'audio/mp4' },
        expiresAt: '2026-12-23T00:00:00Z',
    });
    post.mockResolvedValue({});
});

it.each([
    ['a.m4a', 'audio/x-m4a', 'audio/mp4'],
    ['a.m4a', 'audio/mp4', 'audio/mp4'],
    ['a.M4A', '', 'audio/mp4'],
    ['a.mp3', 'audio/mp3', 'audio/mpeg'],
    ['a.jpg', 'image/jpeg', 'image/jpeg'],
    ['a.wav', 'audio/wav', null],
    ['a.svg', 'image/svg+xml', null],
])('reads the type of %s (%s) as %s', (name, type, expected) => {
    expect(mediaType(file(name, type))).toBe(expected);
});

it.each([
    ['AUDIO', file('a.mp3', '', 51 * 2 ** 20), 'size'],
    ['AUDIO', file('a.wav', 'audio/wav'), 'type'],
    ['AUDIO', file('a.png', 'image/png'), 'type'],
    ['AUDIO', file('a.mp3', '', 0), 'type'],
    ['IMAGE', file('a.png', '', 6 * 2 ** 20), 'size'],
    ['COVER', file('a.png', '', 6 * 2 ** 20), 'size'],
] as const)('refuses a wrong %s before asking', async (kind, wrong, why) => {
    await screen.render(<Field kind={kind} />);
    await attach(input(), wrong);
    expect(text()).toContain(
        messages.content.media[kind === 'COVER' ? 'IMAGE' : kind][why],
    );
    expect(api.createUpload).not.toHaveBeenCalled();
});

it('sends every signed field, then the file, and attaches it', async () => {
    await screen.render(<Field />);
    const sent = file('new.m4a', 'audio/x-m4a');
    await attach(input(), sent);
    expect(api.createUpload).toHaveBeenCalledWith('AUDIO', 'audio/mp4');
    const [url, body] = post.mock.calls[0];
    expect(url).toBe('https://files.test/bucket');
    expect([...(body as FormData).keys()]).toEqual([
        'key',
        'policy',
        'Content-Type',
        'file',
    ]);
    // Replaces the audio that was there.
    expect(form.getValues('sections.0.media')).toEqual([
        {
            localId: expect.any(String),
            kind: 'AUDIO',
            uploadKey: 'tmp/1',
            url: 'blob:new',
        },
    ]);
    expect(hold).toHaveBeenCalledTimes(1);
});

it('sends a cover without touching the audio of the same part', async () => {
    await screen.render(<Field kind="COVER" />);
    const before = form.getValues('sections.0.media');
    await attach(input(), file('cover.png', 'image/png'));
    expect(api.createUpload).toHaveBeenCalledWith('COVER', 'image/png');
    expect(form.getValues('sections.0.media')).toEqual([
        ...before,
        expect.objectContaining({ kind: 'COVER', uploadKey: 'tmp/1' }),
    ]);
    expect(document.querySelector('img')).not.toBeNull();
    expect(text()).toContain(messages.content.media.coverOwn);
    await click(messages.content.media.coverRemove);
    expect(form.getValues('sections.0.media')).toEqual(before);
    // The drawing that lists show takes its place again.
    expect(document.querySelector('img')).toBeNull();
    expect(document.querySelector('svg[viewBox="0 0 320 180"]')).not.toBeNull();
    expect(text()).toContain(messages.content.media.coverDrawn);
});

it('says how long to wait after too many uploads', async () => {
    vi.mocked(api.createUpload).mockRejectedValue(
        new ApiError(429, 'RATE_LIMITED', undefined, 42),
    );
    await screen.render(<Field />);
    await attach(input(), file('a.mp3', ''));
    expect(text()).toContain('42 giây');
    expect(form.getValues('sections.0.media')[0].id).toBe('m-1');
});

it('attaches nothing after a cancel', async () => {
    post.mockImplementation(
        (_url, _body, config) =>
            new Promise((_, fail) =>
                config!.signal!.addEventListener!('abort', () =>
                    fail(new Error('canceled')),
                ),
            ),
    );
    await screen.render(<Field />);
    await attach(input(), file('a.mp3', ''));
    expect(text()).toContain('Đang tải lên 0%');
    await click(messages.content.media.cancel);
    expect(form.getValues('sections.0.media')[0].id).toBe('m-1');
    expect(text()).not.toContain('Đang tải lên');
    expect(document.querySelector('[role=alert]')).toBeNull();
});

it('gets a new link once when the old one stopped working', async () => {
    const latest = draft();
    latest.sections[0].media[0].url =
        'https://files.test/one.mp3?signature=new';
    vi.mocked(api.getTest).mockResolvedValue(latest);
    await screen.render(<Field />);
    const fail = () =>
        act(async () =>
            document.querySelector('audio')!.dispatchEvent(new Event('error')),
        );
    await fail();
    await settle();
    expect(document.querySelector('audio')!.src).toContain('signature=new');
    await fail();
    expect(api.getTest).toHaveBeenCalledTimes(1);
});

it.each([
    ['TEST_TOO_LARGE', '200 MB'],
    ['DRAFTS_TOO_LARGE', '2 GB'],
])('says %s at the file that was just attached', async (code, limit) => {
    await screen.render(<Field error={new ApiError(422, code)} />);
    expect(text()).not.toContain(limit);
    await attach(input(), file('a.mp3', ''));
    expect(text()).toContain(limit);
});
