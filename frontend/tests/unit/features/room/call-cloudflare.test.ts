import { beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/room/api/call';
import { connectCloudflare } from '@/features/room/call/cloudflare';
import { ApiError } from '@/lib/api/errors';

vi.mock('@/features/room/api/call');

/** As much of the browser's connection as the order of the calls needs. */
class FakePeer {
    static last: FakePeer;
    signalingState = 'stable';
    connectionState = 'new';
    onconnectionstatechange: (() => void) | null = null;
    transceivers: ReturnType<FakePeer['place']>[] = [];
    localDescription: { type: string; sdp: string } | null = null;
    currentLocalDescription: { sdp: string } | null = null;
    constructor() {
        FakePeer.last = this;
    }
    private place(mid: string | null, track: unknown) {
        return {
            mid,
            direction: 'sendonly',
            stop: vi.fn(),
            receiver: { track: { mid } },
            sender: {
                track,
                replaceTrack: vi.fn(() => Promise.resolve()),
                getStats: () =>
                    Promise.resolve(
                        new Map([
                            ['1', { type: 'outbound-rtp', bytesSent: 9 }],
                        ]),
                    ),
            },
        };
    }
    addTransceiver(track: unknown) {
        const one = this.place(null, track);
        this.transceivers.push(one);
        return one;
    }
    getTransceivers = () => this.transceivers;
    createOffer = () => {
        this.transceivers.forEach((one, i) => (one.mid ??= String(i)));
        return Promise.resolve({ type: 'offer', sdp: this.describe() });
    };
    createAnswer = () =>
        Promise.resolve({ type: 'answer', sdp: this.describe() });
    private describe = () =>
        this.transceivers.map(({ mid }) => `a=mid:${mid}\r\n`).join('');
    setLocalDescription = vi.fn((next: { type: string; sdp: string }) => {
        this.signalingState =
            next.type === 'offer' ? 'have-local-offer' : 'stable';
        if (next.type !== 'rollback') this.localDescription = next;
        if (next.type === 'answer') this.currentLocalDescription = next;
        return Promise.resolve();
    });
    setRemoteDescription = vi.fn((next: { type: string; sdp: string }) => {
        if (next.type === 'offer')
            for (const [, mid] of next.sdp.matchAll(/new:(\d+)/g))
                this.transceivers.push(this.place(mid, null));
        else this.currentLocalDescription = this.localDescription;
        this.signalingState =
            next.type === 'offer' ? 'have-remote-offer' : 'stable';
        return Promise.resolve();
    });
    getStats = () => Promise.resolve(new Map());
    close = vi.fn();
    become(state: string) {
        this.connectionState = state;
        this.onconnectionstatechange?.();
    }
}

const place = { roomId: 'room', seatId: 'seat' };
const events = {
    onMedia: vi.fn(),
    onConnected: vi.fn(),
    onStalled: vi.fn(),
    onLost: vi.fn(),
};
const media = () => ({ enabled: true }) as MediaStreamTrack;
const rest = () => new Promise((done) => setTimeout(done));
const connect = () =>
    connectCloudflare(
        place,
        { id: 'seat', silenceSeconds: 45, iceServers: [] },
        events,
    );

beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('RTCPeerConnection', FakePeer);
    vi.mocked(api.sendTracks).mockImplementation((_, __, [track]) =>
        Promise.resolve({
            sdp: 'answer',
            tracks: [
                { id: `track-${track.mid}`, source: track.source, muted: true },
            ],
        }),
    );
    vi.mocked(api.closeMedia).mockResolvedValue({ sdp: 'answer' });
    vi.mocked(api.setTrackMuted).mockResolvedValue({} as never);
    vi.mocked(api.answerViews).mockResolvedValue({} as never);
    let views = 9;
    vi.mocked(api.getViews).mockImplementation((_, tracks) => {
        const given = tracks.map(({ trackId, quality }) => ({
            id: `view-${trackId}`,
            trackId,
            mid: String(++views),
            quality,
        }));
        return Promise.resolve({
            sdp: given.map(({ mid }) => `new:${mid}`).join(' '),
            views: given,
        });
    });
});

it('tells others about a track only once it carries something', async () => {
    const connection = connect();
    expect(await connection.send('MIC', media(), true)).toBe('track-0');
    expect(api.setTrackMuted).toHaveBeenCalledWith(place, 'track-0', true);
});

it('changes the connection one thing at a time', async () => {
    const connection = connect();
    let answer: (given: never) => void = () => {};
    vi.mocked(api.sendTracks).mockReturnValueOnce(
        new Promise((resolve) => (answer = resolve)),
    );
    const sending = connection.send('MIC', media(), false);
    connection.want([{ trackId: 'his', quality: 'HIGH' }]);
    await rest();
    expect(api.getViews).not.toHaveBeenCalled();
    answer({ sdp: 'answer', tracks: [{ id: 'mine' }] } as never);
    await sending;
    await rest();
    expect(events.onMedia).toHaveBeenCalledWith('his', { mid: '10' });
});

it('keeps the first place, which carries the connection of all others', async () => {
    const connection = connect();
    await connection.send('MIC', media(), false);
    await connection.send('CAMERA', media(), false);
    const [first, second] = FakePeer.last.transceivers;
    await connection.stop('MIC');
    expect(first.stop).not.toHaveBeenCalled();
    expect(first.direction).toBe('inactive');
    await connection.stop('CAMERA');
    expect(second.stop).toHaveBeenCalled();
});

it('takes an offer back when Spring had cut the track already', async () => {
    const connection = connect();
    await connection.send('MIC', media(), false);
    vi.mocked(api.closeMedia).mockResolvedValue({ sdp: null });
    await connection.stop('MIC');
    expect(FakePeer.last.signalingState).toBe('stable');
    expect(FakePeer.last.setLocalDescription).toHaveBeenLastCalledWith({
        type: 'rollback',
    });
});

it('gets, changes and drops what the page wants', async () => {
    const connection = connect();
    connection.want([
        { trackId: 'a', quality: 'HIGH' },
        { trackId: 'b', quality: 'LOW' },
    ]);
    await rest();
    expect(api.answerViews).toHaveBeenCalledTimes(1);
    connection.want([{ trackId: 'b', quality: 'HIGH' }]);
    await rest();
    expect(events.onMedia).toHaveBeenLastCalledWith('a', null);
    expect(api.setViewQuality).toHaveBeenCalledWith(place, ['view-b'], 'HIGH');
    expect(api.getViews).toHaveBeenCalledTimes(1);
});

it('gives up a line the provider has forgotten', async () => {
    vi.mocked(api.getViews).mockRejectedValue(
        new ApiError(503, 'CALL_UNAVAILABLE'),
    );
    connect().want([{ trackId: 'a', quality: 'HIGH' }]);
    await rest();
    expect(events.onLost).toHaveBeenCalledTimes(1);
    expect(FakePeer.last.close).toHaveBeenCalled();
});

it('stays after being too fast', async () => {
    const connection = connect();
    vi.mocked(api.getViews).mockRejectedValueOnce(
        new ApiError(429, 'RATE_LIMITED'),
    );
    connection.want([{ trackId: 'a', quality: 'HIGH' }]);
    await rest();
    expect(events.onLost).not.toHaveBeenCalled();
    connection.close();
});

it('gives a short break in the network time to heal', async () => {
    vi.useFakeTimers();
    connect();
    FakePeer.last.become('connected');
    FakePeer.last.become('disconnected');
    expect(events.onStalled).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(3_000);
    FakePeer.last.become('connected');
    vi.advanceTimersByTime(20_000);
    expect(events.onLost).not.toHaveBeenCalled();
    FakePeer.last.become('disconnected');
    vi.advanceTimersByTime(4_000);
    expect(events.onLost).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
});
