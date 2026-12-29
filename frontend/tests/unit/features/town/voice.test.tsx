// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/room/api/call';
import type { Call } from '@/features/room/api/call';
import type {
    CallConnection,
    ConnectionEvents,
    Wanted,
} from '@/features/room/call/connection';
import { DeviceError } from '@/features/room/call/devices';
import { Voice } from '@/features/town/components/voice';
import type { Heard } from '@/features/town/engine/hearing';
import { createTown, type TownState } from '@/features/town/engine/town';
import { createCrowd, type Walker } from '@/features/town/live/crowd';
import { createVoice, type VoiceControl } from '@/features/town/live/voice';
import { alley } from '@/features/town/maps/alley';
import { cafe } from '@/features/town/maps/cafe';
import { ApiError } from '@/lib/api/errors';
import { button, setup, text } from '../../render';

vi.mock('@/features/room/api/call');
vi.mock('@/lib/rooms/use-room-features', () => ({
    useRoomFeatures: () => ({ calls: true }),
}));
vi.mock('@/lib/live/live', () => ({ live: { listen: () => () => {} } }));
vi.mock('@/features/room/call/voice-meter', () => ({
    VoiceMeter: class {
        level = () => 0;
        close = () => {};
    },
}));

/** Stands in for the provider. */
class FakeConnection implements CallConnection {
    static last: FakeConnection;
    wanted: string[] = [];
    loud: Record<string, number> = {};
    constructor(readonly events: ConnectionEvents) {
        FakeConnection.last = this;
    }
    send = vi.fn(async () => 'my-mic');
    swap = vi.fn(async () => {});
    mute = vi.fn(async () => {});
    stop = vi.fn(async () => {});
    want = (tracks: Wanted[]) =>
        void (this.wanted = tracks.map(({ trackId }) => trackId));
    calm = vi.fn();
    levels = () => this.loud;
    health = async () => ({ loss: 0, kbps: 1000 });
    close = vi.fn();
}

const microphone = () => ({ enabled: true, stop: vi.fn(), onended: null });
const person = (userId: string, source: 'MIC' | 'CAMERA' = 'MIC') => ({
    userId,
    me: userId === 'me',
    hidden: false,
    tracks: [{ id: `${userId}-track`, source, muted: false }],
});
const inCall = (...ids: string[]) =>
    ({
        seatId: 'seat',
        people: ids.map((id) => person(id)),
    }) as unknown as Call;

let town: TownState;
let crowd: ReturnType<typeof createCrowd>;
let heard: Record<string, Heard>;
let loud: Record<string, number>;
let open: ReturnType<typeof vi.fn>;
let problems: unknown[];
let voice: VoiceControl;
let stop: (() => void) | undefined;

const stand = (id: string, x: number, z: number, more: Partial<Walker> = {}) =>
    crowd.hear([
        {
            id,
            place: 'ALLEY',
            x: town.player.x + x,
            z: town.player.z + z,
            face: 0,
            pace: 0,
            air: 0,
            seat: false,
            ...more,
        },
    ]);
const later = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(api.enterCall).mockResolvedValue({
        id: 'seat',
        silenceSeconds: 45,
        iceServers: [],
    });
    vi.mocked(api.leaveCall).mockResolvedValue({} as never);
    town = createTown({ alley, cafe }, true);
    crowd = createCrowd(() => Date.now());
    heard = {};
    loud = {};
    problems = [];
    open = vi.fn(async () => microphone());
    const speakers = {
        play: vi.fn(),
        place: (id: string, at: Heard) => void (heard[id] = at),
        levels: () => loud,
        resume: vi.fn(),
        mute: vi.fn(),
        stop: vi.fn(),
    };
    voice = createVoice(
        town,
        crowd,
        (error) => problems.push(error),
        speakers,
        (_, __, events) => new FakeConnection(events),
        open as never,
    );
});
afterEach(() => {
    stop?.();
    stop = undefined;
    vi.useRealTimers();
    vi.clearAllMocks();
});

async function enter(...ids: string[]) {
    stop = voice.start('a1');
    await later(0);
    voice.update(inCall('me', ...ids));
    await later(1_000);
}

it('listens without asking for the microphone, to who is near', async () => {
    stand('near', 3, 0);
    stand('far', 0, 12);
    await enter('near', 'far');
    expect(open).not.toHaveBeenCalled();
    expect(FakeConnection.last.wanted).toEqual(['near-track']);
    expect(heard['near-track'].volume).toBeGreaterThan(0.3);

    stand('near', 0, 14);
    stand('far', 0, 9);
    await later(1_000);
    expect(FakeConnection.last.wanted).toEqual(['far-track']);
});

it('hears people on the side where they stand', async () => {
    town.controls.look.yaw = 0;
    stand('right', 4, 0);
    stand('left', -4, 0);
    await enter('right', 'left');
    expect(heard['right-track'].pan).toBeGreaterThan(0.5);
    expect(heard['left-track'].pan).toBeLessThan(-0.5);
});

it('hears nobody through the wall of the café', async () => {
    stand('guest', 1, 0, { place: 'CAFE' });
    await enter('guest');
    expect(FakeConnection.last.wanted).toEqual([]);
    town.enter('cafe');
    stand('guest', 1, 0, { place: 'CAFE' });
    await later(1_000);
    expect(FakeConnection.last.wanted).toEqual(['guest-track']);
});

it('says who talks and turns the street down meanwhile', async () => {
    const duck = vi.spyOn(town.sound, 'duck');
    stand('near', 2, 0);
    await enter('near');
    loud = { 'near-track': 0.4 };
    await later(600);
    expect(voice.voice.getState().speaking).toEqual(['near']);
    expect(duck).toHaveBeenLastCalledWith(true);
    loud = {};
    await later(2_000);
    expect(voice.voice.getState().speaking).toEqual([]);
    expect(duck).toHaveBeenLastCalledWith(false);
});

it('opens the microphone at the first word and only mutes it afterwards', async () => {
    await enter();
    voice.talk.press(0);
    await later(0);
    expect(open).toHaveBeenCalledTimes(1);
    expect(FakeConnection.last.send).toHaveBeenCalled();
    voice.talk.release();
    await later(0);
    expect(FakeConnection.last.mute).toHaveBeenLastCalledWith('MIC', true);
    voice.talk.press(5_000);
    await later(0);
    expect(open).toHaveBeenCalledTimes(1);
    expect(FakeConnection.last.mute).toHaveBeenLastCalledWith('MIC', false);
});

it('stays silent when the key was let go before the browser had asked', async () => {
    let give!: (media: object) => void;
    open.mockReturnValue(new Promise((done) => (give = done)));
    await enter();
    voice.talk.press(0);
    voice.talk.release();
    const media = microphone();
    give(media);
    await later(0);
    expect(media.enabled).toBe(false);
    expect(voice.call.getState().own.MIC?.muted).toBe(true);
});

it('goes on listening without a microphone', async () => {
    open.mockRejectedValue(new DeviceError('denied'));
    stand('near', 2, 0);
    await enter('near');
    voice.talk.toggle();
    await later(0);
    expect(problems).toEqual([new DeviceError('denied')]);
    expect(voice.voice.getState().talking).toBe('no');
    expect(voice.call.getState().status).toBe('in');
    expect(FakeConnection.last.wanted).toEqual(['near-track']);
});

it('lets go of the microphone and the seat when it is over', async () => {
    const media = microphone();
    open.mockResolvedValue(media);
    await enter();
    voice.talk.toggle();
    await later(0);
    stop!();
    stop = undefined;
    expect(media.stop).toHaveBeenCalled();
    expect(api.leaveCall).toHaveBeenCalledWith({
        roomId: 'a1',
        seatId: 'seat',
    });
});

const { render } = setup();
it('says why there are no voices', async () => {
    vi.mocked(api.getCall).mockResolvedValue(inCall('me'));
    vi.mocked(api.enterCall).mockRejectedValue(
        new ApiError(503, 'CALL_PAUSED'),
    );
    await render(
        <Voice
            alleyId="a1"
            town={town}
            crowd={crowd}
            muted={false}
            onSpeaking={() => {}}
        />,
    );
    await later(10);
    expect(text()).toContain('Giọng nói tạm nghỉ đến tháng sau');
    expect(button('Nghe và nói ở đây')).toBeUndefined();
});
