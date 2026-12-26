import { describe, expect, it } from 'vitest';
import type { Call } from '@/features/room/api/call';
import { withQuietVoice } from '@/features/room/call/cloudflare';
import { NetworkWatch } from '@/features/room/call/network';
import { wantedTracks } from '@/features/room/call/wanted';

describe('what a page asks for', () => {
    const call: Call = {
        mode: 'FULL',
        quality: 'HIGH',
        minutesLeft: 100,
        maxPeople: 12,
        maxCameras: 6,
        seatId: 'mine',
        people: [
            {
                userId: 'me',
                me: true,
                hidden: false,
                tracks: [{ id: 'my-mic', source: 'MIC', muted: false }],
            },
            {
                userId: 'binh',
                me: false,
                hidden: false,
                tracks: [
                    { id: 'mic', source: 'MIC', muted: false },
                    { id: 'camera', source: 'CAMERA', muted: false },
                    { id: 'screen', source: 'SCREEN', muted: false },
                ],
            },
        ],
    };
    const page = {
        shown: { camera: 640, screen: 900 },
        audioOnly: false,
        weakness: 0,
    } as const;
    const ids = (wanted: ReturnType<typeof wantedTracks>) =>
        wanted.map(({ trackId }) => trackId);

    it('gets everything it shows, never its own', () => {
        expect(wantedTracks(call, page)).toEqual([
            { trackId: 'mic', quality: 'HIGH' },
            { trackId: 'camera', quality: 'HIGH' },
            { trackId: 'screen', quality: 'HIGH' },
        ]);
    });

    it('leaves out pictures nobody looks at, but keeps the voice', () => {
        expect(ids(wantedTracks(call, { ...page, shown: {} }))).toEqual([
            'mic',
        ]);
    });

    it.each([
        ['the learner wants sound only', call, { ...page, audioOnly: true }],
        ['the network is very weak', call, { ...page, weakness: 2 as const }],
        ['the month is used up', { ...call, mode: 'AUDIO_ONLY' }, page],
        ['the day is used up', { ...call, minutesLeft: 0 }, page],
    ])('gets only voices when %s', (_, now, how) => {
        expect(ids(wantedTracks(now as Call, how))).toEqual(['mic']);
    });

    it.each([
        ['a small tile', call, { ...page, shown: { camera: 200 } }],
        [
            'a weak network',
            call,
            { ...page, shown: { camera: 640 }, weakness: 1 as const },
        ],
        [
            'a room that studies',
            { ...call, quality: 'LOW' },
            { ...page, shown: { camera: 640 } },
        ],
    ])('takes the small picture for %s', (_, now, how) => {
        expect(wantedTracks(now as Call, how)).toContainEqual({
            trackId: 'camera',
            quality: 'LOW',
        });
    });
});

describe('a weak network', () => {
    const good = { loss: 0, kbps: 2000 };
    const lossy = { loss: 0.2, kbps: 2000 };
    const looks = (watch: NetworkWatch, health: typeof good, from: number) => {
        const seen: number[] = [];
        for (let second = 0; second <= 60; second += 2)
            seen.push(watch.look(health, from + second * 1000));
        return seen;
    };

    it('loses the big picture after ten bad seconds, then all pictures', () => {
        const seen = looks(new NetworkWatch(), lossy, 0);
        expect(seen[4]).toBe(0);
        expect(seen[5]).toBe(1);
        expect(seen[10]).toBe(2);
        expect(seen.at(-1)).toBe(2);
    });

    it('counts too little room the same as lost packets', () => {
        const seen = looks(new NetworkWatch(), { loss: 0, kbps: 100 }, 0);
        expect(seen[5]).toBe(1);
    });

    it('does not mind a short hiccup or an unknown speed', () => {
        const watch = new NetworkWatch();
        watch.look(lossy, 0);
        watch.look(lossy, 8_000);
        expect(watch.look(good, 9_000)).toBe(0);
        expect(watch.look(lossy, 12_000)).toBe(0);
        expect(watch.look({ loss: 0, kbps: null }, 30_000)).toBe(0);
    });

    it('takes pictures back, and later each time it was too early', () => {
        const watch = new NetworkWatch();
        const back = (from: number) => {
            for (let second = 0; second < 400; second++)
                if (watch.look(good, from + second * 1000) === 0) return second;
        };
        const worse = (from: number) => {
            watch.look(lossy, from);
            expect(watch.look(lossy, from + 10_000)).toBe(1);
        };
        worse(0);
        const first = back(20_000)!;
        worse(500_000);
        expect(back(520_000)!).toBeGreaterThan(first);
    });
});

it('asks for silence to cost nothing, whatever the answer said', () => {
    const answer = (fmtp: string) =>
        `v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\na=rtpmap:111 opus/48000/2\r\n${fmtp}m=video 9 UDP/TLS/RTP/SAVPF 96\r\na=rtpmap:96 VP8/90000\r\n`;
    const wish = 'usedtx=1;maxaveragebitrate=32000';
    expect(withQuietVoice(answer('a=fmtp:111 minptime=10;usedtx=0\r\n'))).toBe(
        answer(`a=fmtp:111 minptime=10;${wish}\r\n`),
    );
    expect(withQuietVoice(answer(''))).toBe(answer(`a=fmtp:111 ${wish}\r\n`));
    expect(withQuietVoice('v=0\r\nm=video 9 x 96\r\n')).toBe(
        'v=0\r\nm=video 9 x 96\r\n',
    );
});
