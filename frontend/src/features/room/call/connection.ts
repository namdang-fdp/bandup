import type { CallQuality, CallSeat, CallSource, Place } from '../api/call';

/** Something of another person that this page wants to get. */
export type Wanted = { trackId: string; quality: CallQuality };

/** How well media arrives since the last look. */
export type Health = {
    /** Share of packets that got lost, from 0 to 1. */
    loss: number;
    /** What the browser thinks fits through the network, or null when it does not say. */
    kbps: number | null;
};

export type ConnectionEvents = {
    /** Media of somebody else, or null when it is over. */
    onMedia: (trackId: string, media: MediaStreamTrack | null) => void;
    onConnected: () => void;
    /** Nothing arrives right now. It may heal by itself, or `onLost` follows. */
    onStalled: () => void;
    /** Nothing works on this connection any more. A new seat may. */
    onLost: () => void;
};

/**
 * One page in a call. The room screen knows only this, so another provider means another file next
 * to `cloudflare.ts` and nothing else (ADR-014).
 */
export interface CallConnection {
    /** Resolves with the id of the track, once others can really get it. */
    send(
        source: CallSource,
        media: MediaStreamTrack,
        muted: boolean,
    ): Promise<string>;
    /** Another device in the same place. */
    swap(source: CallSource, media: MediaStreamTrack): Promise<void>;
    mute(source: CallSource, muted: boolean): Promise<void>;
    stop(source: CallSource): Promise<void>;
    /** Everything this page wants from now on. Whatever is not in it ends. */
    want(tracks: Wanted[]): void;
    /** While the room studies a camera sends its small picture only. */
    calm(focusing: boolean): void;
    /** How loud each track is, from 0 to 1. Silent ones may be missing. */
    levels(): Record<string, number>;
    health(): Promise<Health>;
    close(): void;
}

export type Connect = (
    place: Place,
    seat: CallSeat,
    events: ConnectionEvents,
) => CallConnection;
