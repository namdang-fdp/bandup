import { ApiError } from '@/lib/api/errors';
import * as api from '../api/call';
import type { CallQuality, CallSource } from '../api/call';
import type {
    CallConnection,
    Connect,
    ConnectionEvents,
    Health,
    Wanted,
} from './connection';

/** The better picture first; Spring asks Cloudflare for these names. */
const cameraLayers = (focusing: boolean): RTCRtpEncodingParameters[] => [
    { rid: 'a', active: !focusing, maxBitrate: 450_000, maxFramerate: 24 },
    {
        rid: 'b',
        scaleResolutionDownBy: 2,
        maxBitrate: focusing ? 80_000 : 120_000,
        maxFramerate: focusing ? 8 : 15,
    },
];
const encodings = (source: CallSource, focusing: boolean) =>
    source === 'CAMERA'
        ? cameraLayers(focusing)
        : source === 'SCREEN'
          ? [{ maxBitrate: 600_000, maxFramerate: 5 }]
          : [{ maxBitrate: 32_000 }];

/** Connecting takes less than this. */
const connecting = 10_000;
/** A short break heals by itself in this time. After it a new seat is faster. */
const healing = 4000;
/** Cloudflare gives a track to others only while it carries media. */
const longestStart = 10_000;
/** Somebody else's track may need a moment longer than its announcement. */
const againAfter = 2_000;

/** Makes the browser send little for a quiet microphone: it follows what the answer allows. */
export const withQuietVoice = (sdp: string) =>
    sdp.replace(/a=rtpmap:(\d+) opus\/48000[^]*?(?=\r?\nm=|$)/g, (section) => {
        const type = /a=rtpmap:(\d+)/.exec(section)![1];
        const wish = 'usedtx=1;maxaveragebitrate=32000';
        const line = new RegExp(`a=fmtp:${type} ([^\\r\\n]*)`);
        if (!line.test(section))
            return section.replace(
                /(a=rtpmap:[^\r\n]*)/,
                `$1\r\na=fmtp:${type} ${wish}`,
            );
        return section.replace(line, (_, old: string) => {
            const kept = old
                .split(';')
                .filter((one) => !/^\s*(usedtx|maxaveragebitrate)=/.test(one));
            return `a=fmtp:${type} ${[...kept, wish].join(';')}`;
        });
    });

type Sending = { id: string; transceiver: RTCRtpTransceiver };
type Getting = {
    viewId: string;
    quality: CallQuality;
    transceiver: RTCRtpTransceiver;
};

/** One RTCPeerConnection to Cloudflare. Spring passes every description on and holds the key. */
export const connectCloudflare: Connect = (place, seat, events) =>
    new CloudflareConnection(place, seat, events);

class CloudflareConnection implements CallConnection {
    private readonly pc: RTCPeerConnection;
    private readonly sending = new Map<CallSource, Sending>();
    /** By track, not by view. */
    private readonly getting = new Map<string, Getting>();
    private wanted: Wanted[] = [];
    private focusing = false;
    private closed = false;
    /** Only one change of the connection at a time, or the descriptions cross. */
    private last: Promise<unknown> = Promise.resolve();
    private arranging = false;
    private again?: ReturnType<typeof setTimeout>;
    private healingTimer?: ReturnType<typeof setTimeout>;
    private packets = { lost: 0, all: 0 };

    constructor(
        private readonly place: api.Place,
        seat: api.CallSeat,
        private readonly events: ConnectionEvents,
    ) {
        this.pc = new RTCPeerConnection({
            bundlePolicy: 'max-bundle',
            iceServers: seat.iceServers.map(({ urls, username, credential }) =>
                username && credential
                    ? { urls, username, credential }
                    : { urls },
            ),
        });
        this.pc.onconnectionstatechange = () => this.changed();
    }

    private changed() {
        const { connectionState: state } = this.pc;
        const loseIn = (time: number) => {
            this.healingTimer = setTimeout(() => this.lose(), time);
        };
        clearTimeout(this.healingTimer);
        if (state === 'connected') this.events.onConnected();
        else if (state === 'failed') this.lose();
        else if (state === 'disconnected') {
            this.events.onStalled();
            loseIn(healing);
        } else loseIn(connecting);
    }

    private lose() {
        if (this.closed) return;
        this.close();
        this.events.onLost();
    }

    private inTurn<T>(work: () => Promise<T>): Promise<T> {
        const turn = this.last.then(() => {
            if (this.closed) throw new Error('The connection is closed');
            return work();
        });
        this.last = turn.catch(() => {});
        return turn;
    }

    async send(source: CallSource, media: MediaStreamTrack, muted: boolean) {
        media.enabled = !muted;
        // Letters have to stay sharp, faces have to move.
        if (source !== 'MIC')
            media.contentHint = source === 'SCREEN' ? 'detail' : 'motion';
        const sending = await this.inTurn(async () => {
            const transceiver = this.pc.addTransceiver(media, {
                direction: 'sendonly',
                sendEncodings: encodings(source, this.focusing),
            });
            try {
                const sdp = await this.offer();
                const answer = await api.sendTracks(this.place, sdp, [
                    { mid: transceiver.mid!, source },
                ]);
                await this.pc.setRemoteDescription({
                    type: 'answer',
                    sdp: withQuietVoice(answer.sdp),
                });
                const sending = { id: answer.tracks[0].id, transceiver };
                this.sending.set(source, sending);
                return sending;
            } catch (error) {
                await this.takeBack(transceiver);
                throw error;
            }
        });
        await this.flows(sending);
        await api.setTrackMuted(this.place, sending.id, !media.enabled);
        return sending.id;
    }

    private async offer() {
        await this.pc.setLocalDescription(await this.pc.createOffer());
        return this.pc.localDescription!.sdp;
    }

    /**
     * Gives a place back for the next track. All media shares the connection of the first place, and
     * refusing that one ends it for everybody else, so the first place only falls silent.
     */
    private free(transceiver: RTCRtpTransceiver) {
        const { mid } = transceiver;
        const sdp = this.pc.currentLocalDescription?.sdp;
        const first = /^a=mid:(\S+)/m.exec(sdp ?? '')?.[1];
        if (mid !== null && mid === first) transceiver.direction = 'inactive';
        else transceiver.stop();
    }

    /** Nothing of the last offer happened. */
    private async takeBack(transceiver?: RTCRtpTransceiver) {
        if (this.pc.signalingState === 'have-local-offer')
            await this.pc.setLocalDescription({ type: 'rollback' });
        if (transceiver && this.pc.signalingState !== 'closed')
            this.free(transceiver);
    }

    private async flows({ transceiver }: Sending) {
        const until = Date.now() + longestStart;
        while (!this.closed && Date.now() < until) {
            for (const one of (await transceiver.sender.getStats()).values())
                if (one.type === 'outbound-rtp' && one.bytesSent > 0) return;
            await new Promise((done) => setTimeout(done, 100));
        }
    }

    async swap(source: CallSource, media: MediaStreamTrack) {
        const sending = this.sending.get(source);
        if (!sending) return;
        const { sender } = sending.transceiver;
        media.enabled = sender.track?.enabled ?? true;
        if (source === 'CAMERA') media.contentHint = 'motion';
        await sender.replaceTrack(media);
    }

    async mute(source: CallSource, muted: boolean) {
        const sending = this.sending.get(source);
        const media = sending?.transceiver.sender.track;
        if (!sending || !media) return;
        // Here first: nobody may be heard while the network is slow.
        media.enabled = !muted;
        await api.setTrackMuted(this.place, sending.id, muted);
    }

    async stop(source: CallSource) {
        const sending = this.sending.get(source);
        if (!sending) return;
        this.sending.delete(source);
        await sending.transceiver.sender.replaceTrack(null);
        await this.inTurn(() =>
            this.end([sending.transceiver], { trackIds: [sending.id] }),
        );
    }

    private async end(
        transceivers: RTCRtpTransceiver[],
        ids: Parameters<typeof api.closeMedia>[2],
    ) {
        transceivers.forEach((one) => this.free(one));
        try {
            const sdp = await this.offer();
            const answer = await api.closeMedia(this.place, sdp, ids);
            // Spring had cut them already, so Cloudflare has nothing to answer.
            if (!answer.sdp) return await this.takeBack();
            await this.pc.setRemoteDescription({
                type: 'answer',
                sdp: withQuietVoice(answer.sdp),
            });
        } catch (error) {
            await this.takeBack();
            throw error;
        }
    }

    want(tracks: Wanted[]) {
        this.wanted = tracks;
        this.arrange();
    }

    /** Brings what arrives in line with the newest wishes, however many came meanwhile. */
    private arrange() {
        if (this.arranging || this.closed) return;
        this.arranging = true;
        clearTimeout(this.again);
        this.inTurn(async () => {
            this.arranging = false;
            const wanted = new Map(
                this.wanted.map((one) => [one.trackId, one.quality]),
            );
            await this.drop(
                [...this.getting].filter(([trackId]) => !wanted.has(trackId)),
            );
            await this.sharpen(wanted);
            const missing = [...wanted]
                .filter(([trackId]) => !this.getting.has(trackId))
                .map(([trackId, quality]) => ({ trackId, quality }));
            if (missing.length) await this.get(missing);
        }).catch((error: unknown) => {
            this.arranging = false;
            // A lost seat, a provider in trouble or a broken description: only a new line helps.
            // Being too fast or not allowed is no reason to leave everybody.
            const small =
                error instanceof ApiError &&
                (error.status === 429 ||
                    error.code === 'CALL_AUDIO_ONLY' ||
                    error.code === 'CALL_MINUTES_USED' ||
                    error.code === 'NETWORK_ERROR');
            if (small) this.later();
            else this.lose();
        });
    }

    private later() {
        clearTimeout(this.again);
        if (!this.closed)
            this.again = setTimeout(() => this.arrange(), againAfter);
    }

    private async drop(gone: [string, Getting][]) {
        if (!gone.length) return;
        for (const [trackId] of gone) {
            this.getting.delete(trackId);
            this.events.onMedia(trackId, null);
        }
        await this.end(
            gone.map(([, { transceiver }]) => transceiver),
            { viewIds: gone.map(([, { viewId }]) => viewId) },
        );
    }

    private async sharpen(wanted: Map<string, CallQuality>) {
        for (const quality of ['LOW', 'HIGH'] as const) {
            const views = [...this.getting].filter(
                ([trackId, view]) =>
                    wanted.get(trackId) === quality && view.quality !== quality,
            );
            if (!views.length) continue;
            views.forEach(([, view]) => (view.quality = quality));
            await api.setViewQuality(
                this.place,
                views.map(([, { viewId }]) => viewId),
                quality,
            );
        }
    }

    private async get(missing: Wanted[]) {
        const answer = await api.getViews(this.place, missing);
        if (answer.sdp) {
            await this.pc.setRemoteDescription({
                type: 'offer',
                sdp: answer.sdp,
            });
            await this.pc.setLocalDescription(await this.pc.createAnswer());
            await api.answerViews(this.place, this.pc.localDescription!.sdp);
        }
        for (const { id: viewId, trackId, mid } of answer.views) {
            const transceiver = this.pc
                .getTransceivers()
                .find((one) => one.mid === mid);
            if (!transceiver) continue;
            const quality = missing.find((one) => one.trackId === trackId)!;
            this.getting.set(trackId, {
                viewId,
                transceiver,
                quality: quality.quality,
            });
            this.events.onMedia(trackId, transceiver.receiver.track);
        }
        if (answer.views.length < missing.length) this.later();
    }

    calm(focusing: boolean) {
        if (focusing === this.focusing) return;
        this.focusing = focusing;
        const sender = this.sending.get('CAMERA')?.transceiver.sender;
        if (!sender) return;
        const parameters = sender.getParameters();
        const layers = cameraLayers(focusing);
        parameters.encodings.forEach((one) =>
            Object.assign(
                one,
                layers.find(({ rid }) => rid === one.rid),
                // Changing this one is not allowed.
                { scaleResolutionDownBy: one.scaleResolutionDownBy },
            ),
        );
        sender.setParameters(parameters).catch(() => {});
    }

    levels() {
        const levels: Record<string, number> = {};
        for (const [trackId, { transceiver }] of this.getting) {
            const [source] = transceiver.receiver.getSynchronizationSources();
            if (source?.audioLevel) levels[trackId] = source.audioLevel;
        }
        return levels;
    }

    async health(): Promise<Health> {
        const before = this.packets;
        const now = { lost: 0, all: 0 };
        let kbps: number | null = null;
        for (const one of (await this.pc.getStats()).values()) {
            if (one.type === 'inbound-rtp') {
                now.lost += Math.max(0, one.packetsLost);
                now.all += one.packetsReceived + Math.max(0, one.packetsLost);
            }
            if (one.type === 'candidate-pair' && one.nominated) {
                const bits =
                    one.availableIncomingBitrate ??
                    // Without a picture the browser never finds out how much would fit.
                    (this.sending.has('CAMERA')
                        ? one.availableOutgoingBitrate
                        : undefined);
                if (bits) kbps = bits / 1000;
            }
        }
        this.packets = now;
        const all = now.all - before.all;
        return {
            loss: all > 0 ? Math.max(0, now.lost - before.lost) / all : 0,
            kbps,
        };
    }

    close() {
        if (this.closed) return;
        this.closed = true;
        clearTimeout(this.again);
        clearTimeout(this.healingTimer);
        this.pc.onconnectionstatechange = null;
        this.pc.close();
        for (const trackId of this.getting.keys())
            this.events.onMedia(trackId, null);
        this.getting.clear();
        this.sending.clear();
    }
}
