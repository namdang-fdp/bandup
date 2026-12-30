import { ApiError } from '@/lib/api/errors';
import type { StoreApi } from 'zustand';
import * as api from '../api/call';
import type { Call, CallSource, Place } from '../api/call';
import { outside, useCall, useCallPreferences } from '../stores/call';
import type { CallEnd, Own } from '../stores/call';
import { connectCloudflare } from './cloudflare';
import type { CallConnection, Connect } from './connection';
import { openDevice } from './devices';
import { VoiceMeter } from './voice-meter';
import { NetworkWatch } from './network';
import { wantedTracks } from './wanted';

const beatEvery = 15_000;
/** The socket reminds a page the browser has put to sleep. */
const beatAtLeast = 10_000;
const levelsEvery = 200;
const healthEvery = 2_000;
const longestWait = 15_000;
const mostTries = 10;
/** Quieter than this is breathing or a fan. */
const loud = 0.02;
/** Between two words somebody still speaks. */
const speaksFor = 700;

type Store = Pick<StoreApi<typeof outside>, 'getState' | 'setState'>;

/**
 * This tab in the call of one room: the seat, what it sends, what it gets, and coming back after
 * the network was gone. It lives outside React, because the learner walks through pages meanwhile.
 */
export class CallSession {
    private connection: CallConnection | null = null;
    private call: Call | null = null;
    private focusing = false;
    private visit = 0;
    private lastBeat = 0;
    private tries = 0;
    private readonly heard = new Map<string, number>();
    private network = new NetworkWatch();
    private timers: ReturnType<typeof setInterval>[] = [];
    private retry?: ReturnType<typeof setTimeout>;
    private voice: VoiceMeter | null = null;

    constructor(
        private readonly store: Store = useCall,
        private readonly connect: Connect = connectCloudflare,
        private readonly open: typeof openDevice = openDevice,
        /** What this page gets. In the alley that is not everybody. */
        private readonly choose: typeof wantedTracks = wantedTracks,
    ) {}

    private get place(): Place | null {
        const { roomId, seatId } = this.store.getState();
        return roomId && seatId ? { roomId, seatId } : null;
    }

    /** Takes a seat. What the learner turned on before is sent as soon as they sit. */
    async enter(roomId: string) {
        const { status, own } = this.store.getState();
        if (status !== 'out') return;
        this.tries = 0;
        this.store.setState({
            ...outside,
            own,
            shown: this.store.getState().shown,
            roomId,
            status: 'entering',
        });
        window.addEventListener('pagehide', this.vanish);
        await this.sit();
    }

    private async sit() {
        const visit = ++this.visit;
        const { roomId } = this.store.getState();
        try {
            const seat = await api.enterCall(roomId!);
            if (visit !== this.visit) {
                await api.leaveCall({ roomId: roomId!, seatId: seat.id });
                return;
            }
            const place = { roomId: roomId!, seatId: seat.id };
            this.lastBeat = Date.now();
            this.store.setState({ seatId: seat.id, status: 'in' });
            this.network = new NetworkWatch();
            this.connection = this.connect(place, seat, {
                onMedia: (trackId, media) => this.receive(trackId, media),
                onConnected: () => {
                    this.tries = 0;
                    this.store.setState({ stalled: false });
                },
                onStalled: () => this.store.setState({ stalled: true }),
                onLost: () => {
                    if (visit === this.visit) this.comeBack();
                },
            });
            this.connection.calm(this.focusing);
            this.watch();
            this.arrange();
            for (const source of ['MIC', 'CAMERA', 'SCREEN'] as const)
                void this.send(source).catch(() => this.turnOff(source));
        } catch (error) {
            if (visit !== this.visit) return;
            const end = endOf(error);
            if (end) this.end(end);
            else this.comeBack();
        }
    }

    /** The line is broken. The devices stay open, so nobody has to press anything again. */
    private comeBack() {
        const { status } = this.store.getState();
        if (status === 'out') return;
        this.disconnect();
        this.visit++;
        if (++this.tries > mostTries) {
            this.end('FAILED');
            return;
        }
        this.store.setState(({ own }) => ({
            status: 'reconnecting',
            seatId: null,
            own: withoutTracks(own),
        }));
        const wait = Math.min(longestWait, 500 * 2 ** this.tries);
        clearTimeout(this.retry);
        this.retry = setTimeout(
            () => void this.sit(),
            wait * (0.5 + Math.random() / 2),
        );
    }

    leave() {
        const { place } = this;
        if (this.store.getState().status === 'out') return;
        this.end(null);
        if (place) void api.leaveCall(place).catch(() => {});
    }

    private end(ended: CallEnd | null) {
        this.visit++;
        clearTimeout(this.retry);
        this.disconnect();
        window.removeEventListener('pagehide', this.vanish);
        for (const one of Object.values(this.store.getState().own))
            one.media?.stop();
        this.voice?.close();
        this.voice = null;
        this.store.setState({
            ...outside,
            shown: this.store.getState().shown,
            ended,
        });
    }

    private disconnect() {
        this.timers.forEach(clearInterval);
        this.timers = [];
        this.connection?.close();
        this.connection = null;
        this.heard.clear();
        this.store.setState({
            media: {},
            speaking: [],
            weakness: 0,
            stalled: false,
        });
    }

    private readonly vanish = () => {
        const { place } = this;
        if (place) void api.leaveCall(place).catch(() => {});
    };

    private watch() {
        this.timers = [
            setInterval(() => void this.beat(), beatEvery),
            setInterval(() => this.listen(), levelsEvery),
            setInterval(() => void this.examine(), healthEvery),
        ];
    }

    /** Also called when the socket shows a sign of life. */
    async beat() {
        const { place } = this;
        if (!place || Date.now() - this.lastBeat < beatAtLeast) return;
        this.lastBeat = Date.now();
        try {
            await api.keepSeat(place);
        } catch (error) {
            // Without an answer the media may still flow. The next one tells.
            if (lostSeat(error) && place.seatId === this.place?.seatId)
                this.comeBack();
        }
    }

    /** Spring closed a seat. */
    ended(seatId: string, reason: string) {
        if (seatId !== this.store.getState().seatId) return;
        if (reason === 'SILENT' || reason === 'FAILED') this.comeBack();
        else if (reason === 'LEFT') this.end(null);
        else this.end(reason as CallEnd);
    }

    /** Takes in who is in the call and what they send. */
    update(call: Call | undefined) {
        if (!call) return;
        this.call = call;
        const { seatId } = this.store.getState();
        if (seatId && call.seatId === seatId) this.compareOwn(call);
        this.arrange();
    }

    /** Whatever Spring no longer lists was turned off by the host or by a cap. */
    private compareOwn(call: Call) {
        const mine = call.people.find(({ me }) => me)?.tracks ?? [];
        const { own } = this.store.getState();
        for (const [source, one] of Object.entries(own))
            if (one.trackId && !mine.some(({ id }) => id === one.trackId))
                void this.turnOff(source as CallSource);
    }

    arrange() {
        if (!this.call || !this.connection) return;
        const { shown, weakness } = this.store.getState();
        const hidden = document.visibilityState === 'hidden';
        this.connection.want(
            this.choose(this.call, {
                shown: hidden ? {} : shown,
                audioOnly: useCallPreferences.getState().audioOnly,
                weakness,
            }),
        );
    }

    calm(focusing: boolean) {
        this.focusing = focusing;
        this.connection?.calm(focusing);
    }

    private receive(trackId: string, media: MediaStreamTrack | null) {
        this.store.setState((state) => {
            const all = { ...state.media };
            if (media) all[trackId] = media;
            else delete all[trackId];
            return { media: all };
        });
    }

    /** Opens the device and sends it if this page is in the call. */
    async turnOn(source: CallSource) {
        const { own } = this.store.getState();
        const already = own[source];
        if (already?.media) {
            if (already.muted) await this.mute(false);
            return;
        }
        this.setOwn(source, { media: null, trackId: null, muted: false });
        try {
            const media = await this.open(source, deviceOf(source));
            if (!this.store.getState().own[source]) {
                // Turned off again while the browser was asking.
                media.stop();
                return;
            }
            this.setOwn(source, { media, trackId: null, muted: false });
            // Unplugged, or the browser's own button to stop sharing.
            media.onended = () => void this.turnOff(source);
            if (source === 'MIC') this.voice = new VoiceMeter(media);
            await this.send(source);
        } catch (error) {
            await this.turnOff(source);
            throw error;
        }
    }

    private async send(source: CallSource) {
        const { connection, visit } = this;
        const one = this.store.getState().own[source];
        if (!connection || !one?.media || one.trackId) return;
        try {
            const trackId = await connection.send(source, one.media, one.muted);
            const now = this.store.getState().own[source];
            if (visit !== this.visit) return;
            if (now?.media) this.setOwn(source, { ...now, trackId });
            else await connection.stop(source);
        } catch (error) {
            // The connection broke meanwhile. The next one sends it.
            if (visit !== this.visit) return;
            throw error;
        }
    }

    async turnOff(source: CallSource) {
        const one = this.store.getState().own[source];
        if (!one) return;
        this.setOwn(source, null);
        if (one.media) {
            one.media.onended = null;
            one.media.stop();
        }
        if (source === 'MIC') {
            this.voice?.close();
            this.voice = null;
        }
        const { connection } = this;
        await connection?.stop(source).catch(() => {
            // Both sides may see the connection differently now.
            if (connection === this.connection) this.comeBack();
        });
    }

    /** The microphone stays open, so speaking again takes no time. */
    async mute(muted: boolean) {
        const mic = this.store.getState().own.MIC;
        if (!mic) return;
        this.setOwn('MIC', { ...mic, muted });
        if (mic.media) mic.media.enabled = !muted;
        await this.connection?.mute('MIC', muted);
    }

    /** Another device while the old one is on. */
    async change(source: 'MIC' | 'CAMERA') {
        const one = this.store.getState().own[source];
        if (!one?.media) return;
        const media = await this.open(source, deviceOf(source));
        media.enabled = !one.muted;
        media.onended = () => void this.turnOff(source);
        one.media.onended = null;
        await this.connection?.swap(source, media);
        one.media.stop();
        if (source === 'MIC') {
            this.voice?.close();
            this.voice = new VoiceMeter(media);
        }
        const now = this.store.getState().own[source];
        if (now) this.setOwn(source, { ...now, media });
        else media.stop();
    }

    private setOwn(source: CallSource, one: Own | null) {
        this.store.setState((state) => {
            const own = { ...state.own };
            if (one) own[source] = one;
            else delete own[source];
            return { own };
        });
    }

    private listen() {
        const now = Date.now();
        const levels = { ...this.connection?.levels() };
        const mic = this.store.getState().own.MIC;
        if (mic?.trackId && !mic.muted && this.voice)
            levels[mic.trackId] = this.voice.level();
        for (const [trackId, level] of Object.entries(levels))
            if (level > loud) this.heard.set(trackId, now);
        const speaking = [...this.heard]
            .filter(([, at]) => now - at < speaksFor)
            .map(([trackId]) => trackId)
            .sort();
        const before = this.store.getState().speaking;
        if (speaking.join() !== before.join())
            this.store.setState({ speaking });
    }

    private async examine() {
        const { connection } = this;
        if (!connection) return;
        const health = await connection.health();
        if (connection !== this.connection) return;
        const weakness = this.network.look(health, Date.now());
        if (weakness === this.store.getState().weakness) return;
        this.store.setState({ weakness });
        this.arrange();
    }

    /** How loud the own microphone is, for trying it out. */
    ownLevel = () => this.voice?.level() ?? 0;
}

const deviceOf = (source: CallSource) => {
    const { mic, camera } = useCallPreferences.getState();
    return source === 'MIC' ? mic : source === 'CAMERA' ? camera : null;
};

const withoutTracks = (own: Partial<Record<CallSource, Own>>) =>
    Object.fromEntries(
        Object.entries(own).map(([source, one]) => [
            source,
            { ...one, trackId: null },
        ]),
    );

const lostSeat = (error: unknown) =>
    error instanceof ApiError &&
    (error.code === 'CALL_SEAT_LOST' || error.status === 404);

/** Trying again would end the same. */
function endOf(error: unknown): CallEnd | null {
    if (!(error instanceof ApiError)) return null;
    if (error.code === 'CALL_FULL') return 'FULL';
    if (error.code === 'CALL_LOCKED') return 'LOCKED';
    if (error.code === 'CALL_PAUSED') return 'PAUSED';
    if (error.code === 'CALL_SEAT_LOST') return 'MOVED';
    if (error.status === 403 || error.status === 404) return 'REMOVED';
    return null;
}

export const callSession = new CallSession();
