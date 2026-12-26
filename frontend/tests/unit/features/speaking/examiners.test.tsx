// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/speaking/api/speaking';
import { Avaturn } from '@/features/speaking/components/avaturn';
import { Examiners } from '@/features/speaking/components/examiners';
import { sendToStorage } from '@/lib/api/storage';
import messages from '../../../../messages/vi.json';
import { attach, button, click, setup, text, write } from '../../render';
import { examiner } from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/speaking/api/speaking');
vi.mock('@/features/speaking/components/avaturn');
vi.mock('@/lib/api/storage');

const t = messages.speaking.examiners;
const screen = setup();
const list = vi.mocked(api.listExaminers);
const create = vi.mocked(api.createExaminer);
const voices = ['en-US-JennyNeural', 'en-GB-SoniaNeural'];

async function open(
    examiners: api.ExaminerInfo[] = [],
    left = 5,
    permissions: string[] = [],
) {
    list.mockResolvedValue({ examiners, voices, left });
    await screen.render(<Examiners />, { permissions });
}
const name = () =>
    document.querySelector<HTMLInputElement>('input:not([type=file])')!;
const picker = () =>
    document.querySelector<HTMLInputElement>('input[type=file]')!;

beforeEach(() => {
    vi.resetAllMocks();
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
    const file = new File(['x'], 'lan.glb');
    await attach(picker(), file);
    expect(vi.mocked(sendToStorage).mock.calls[0][1]).toBe(file);
    expect(create.mock.calls[0][0]).toEqual({
        name: 'Cô Lan',
        voice: voices[0],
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
    await click(t.openAvaturn);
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
    await open([mine, examiner({ id: 'e-2', name: 'Chung' })]);
    expect(document.querySelectorAll('li')).toHaveLength(2);
    expect(
        [...document.querySelectorAll('button')].filter(
            (b) => b.textContent === t.edit,
        ),
    ).toHaveLength(1);
    expect(document.querySelector('[role=switch]')).toBeNull();
    await open([mine], 5, ['content:publish']);
    await click(document.querySelector<HTMLElement>('[role=switch]')!);
    expect(api.shareExaminer).toHaveBeenCalledWith('e-1', true);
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
    expect(text()).toContain(t.closedText);
});
