// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/speaking/api/speaking';
import { Avaturn } from '@/features/speaking/components/avaturn';
import { Examiners } from '@/features/speaking/components/examiners';
import { sendToStorage } from '@/lib/api/storage';
import messages from '../../../../messages/vi.json';
import { attach, button, click, setup, text, write } from '../../render';
import { examiner, voices } from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/speaking/api/speaking');
vi.mock('@/features/speaking/components/avaturn');
vi.mock('@/lib/api/storage');

const t = messages.speaking.examiners;
const screen = setup();
const list = vi.mocked(api.listExaminers);
const create = vi.mocked(api.createExaminer);

async function open(
    examiners: api.ExaminerInfo[] = [],
    left = 5,
    permissions: string[] = [],
) {
    list.mockResolvedValue({ examiners, left });
    history.replaceState(null, '', '/speaking/examiners?new=1');
    await screen.render(<Examiners />, { permissions });
}
const name = () =>
    document.querySelector<HTMLInputElement>('input:not([type=file])')!;
const picker = () =>
    document.querySelector<HTMLInputElement>('input[type=file]')!;

beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(api.listVoices).mockResolvedValue(voices);
    vi.mocked(api.prepareUpload).mockResolvedValue({
        key: 'k',
        url: '/storage',
        fields: {},
        expiresAt: '',
    });
    create.mockResolvedValue(examiner({ status: 'CONVERTING' }));
});

it('sends a file with its name and voice, straight to storage', async () => {
    await open();
    expect((button(t.file) as HTMLButtonElement).disabled).toBe(true);
    await write(name(), ' Cô Lan ');
    await click(messages.speaking.voice.male);
    const file = new File(['x'], 'lan.glb');
    await attach(picker(), file);
    expect(vi.mocked(sendToStorage).mock.calls[0][1]).toBe(file);
    expect(create.mock.calls[0][0]).toEqual({
        name: 'Cô Lan',
        voice: 'en-US-GuyNeural',
        uploadKey: 'k',
    });
});

it.each([
    [new File(['x'], 'photo.jpg'), t.problem.type],
    [
        Object.defineProperty(new File([], 'big.vrm'), 'size', {
            value: 60_000_000,
        }),
        t.problem.size,
    ],
])('refuses other files before sending them (%#)', async (file, problem) => {
    await open();
    await write(name(), 'A');
    await attach(picker(), file);
    expect(text()).toContain(problem);
    expect(sendToStorage).not.toHaveBeenCalled();
});

it('takes the export of Avaturn, but not one that cannot speak', async () => {
    let send!: Parameters<typeof Avaturn>[0]['onExport'];
    vi.mocked(Avaturn).mockImplementation(({ onExport }) => {
        send = onExport;
        return <></>;
    });
    vi.stubGlobal(
        'fetch',
        vi.fn(async () => new Response('glb')),
    );
    await open();
    await write(name(), 'A');
    await click(t.photos);
    await vi.waitFor(() => expect(send).toBeDefined());
    send({ url: 'https://avaturn.example/1', canSpeak: false });
    await vi.waitFor(() => expect(text()).toContain(t.problem.mute));
    expect(fetch).not.toHaveBeenCalled();
    send({ url: 'https://avaturn.example/1', canSpeak: true });
    await vi.waitFor(() => expect(create).toHaveBeenCalledTimes(1));
});

it('says that only photos of oneself or with consent may be used', async () => {
    await open();
    expect(text()).toContain(t.photosTitle);
});

it('changes only what is mine, and shares only with the permission', async () => {
    const mine = examiner({ mine: true, shared: false });
    await open([mine, examiner({ id: 'e-2', name: 'Chung' })], 0);
    expect(document.querySelectorAll('li')).toHaveLength(2);
    expect(button('Thao tác với Chung')).toBeUndefined();
    await click('Thao tác với Cô Lan');
    expect(button(t.edit)).toBeDefined();
    expect(button(t.share)).toBeUndefined();
    await open([mine], 0, ['content:publish']);
    await click(t.share);
    expect(api.shareExaminer).toHaveBeenCalledWith('e-1', true);
});

it('changes the name and the voice', async () => {
    vi.mocked(api.saveExaminer).mockResolvedValue(examiner());
    await open([examiner({ mine: true })], 0);
    expect(text()).toContain('Sonia · Anh');
    await click('Thao tác với Cô Lan');
    await click(t.edit);
    await write(name(), 'Cô Hoa');
    await click(
        document.querySelector<HTMLElement>(
            '[role=radio][value=en-GB-RyanNeural]',
        )!,
    );
    await click(t.save);
    expect(vi.mocked(api.saveExaminer).mock.calls[0]).toEqual([
        'e-1',
        { name: 'Cô Hoa', voice: 'en-GB-RyanNeural' },
    ]);
});

it('explains a face that failed, in words', async () => {
    await open([
        examiner({ mine: true, status: 'FAILED', error: 'NO_FACE_ANIMATION' }),
        examiner({
            id: 'e-2',
            mine: true,
            status: 'FAILED',
            error: 'SOMETHING_NEW',
        }),
    ]);
    expect(text()).toContain(t.failed.NO_FACE_ANIMATION);
    expect(text()).toContain(t.failed.other);
    expect(text()).not.toContain('SOMETHING_NEW');
});

it('offers nothing when no more can be made', async () => {
    await open([], 0);
    expect(picker()).toBeNull();
    expect(text()).toContain(t.closed);
    expect(button(t.new)).toBeUndefined();
});

it('shows only the button that was pressed as playing, when two have one voice', async () => {
    vi.mocked(api.getVoiceSample).mockResolvedValue('/sonia.mp3');
    vi.stubGlobal(
        'Audio',
        class {
            src = '';
            load = vi.fn();
            pause = vi.fn();
            play = async () => {};
        },
    );
    await open([examiner(), examiner({ id: 'e-2', name: 'Cô Mai' })], 0);
    const names = () =>
        [...document.querySelectorAll('li button')].map((element) =>
            element.getAttribute('aria-label'),
        );
    await click(document.querySelector<HTMLElement>('li button')!);
    expect(names()).toEqual(['Dừng Sonia', 'Nghe thử Sonia']);
});
