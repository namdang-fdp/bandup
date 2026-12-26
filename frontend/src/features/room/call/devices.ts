import type { CallSource } from '../api/call';

/** What stands between the learner and their device, in words the screen has. */
export type DeviceProblem = 'denied' | 'missing' | 'busy' | 'unsupported';

export class DeviceError extends Error {
    constructor(readonly problem: DeviceProblem) {
        super(problem);
    }
}

function problemOf(error: unknown): DeviceProblem {
    switch (error instanceof Error ? error.name : '') {
        case 'NotAllowedError':
        case 'SecurityError':
            return 'denied';
        case 'NotFoundError':
        case 'OverconstrainedError':
            return 'missing';
        default:
            return 'busy';
    }
}

const constraints = {
    MIC: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
    },
    CAMERA: {
        width: { ideal: 640 },
        height: { ideal: 360 },
        frameRate: { ideal: 24, max: 24 },
    },
};

/** Asks the browser, and the browser asks the learner the first time. */
export async function openDevice(
    source: CallSource,
    deviceId?: string | null,
): Promise<MediaStreamTrack> {
    const { mediaDevices } = navigator;
    if (!mediaDevices?.getUserMedia) throw new DeviceError('unsupported');
    try {
        if (source === 'SCREEN') {
            if (!mediaDevices.getDisplayMedia)
                throw new DeviceError('unsupported');
            const screen = await mediaDevices.getDisplayMedia({
                video: { frameRate: { max: 5 } },
                audio: false,
            });
            return screen.getVideoTracks()[0];
        }
        const kind = source === 'MIC' ? 'audio' : 'video';
        const open = (exact?: string) =>
            mediaDevices.getUserMedia({
                [kind]: {
                    ...constraints[source],
                    ...(exact && { deviceId: { exact } }),
                },
            });
        // The headset of yesterday may be at home today.
        const stream = await open(deviceId ?? undefined).catch(
            (error: unknown) => {
                if (deviceId && problemOf(error) === 'missing') return open();
                throw error;
            },
        );
        return stream.getTracks()[0];
    } catch (error) {
        throw error instanceof DeviceError
            ? error
            : new DeviceError(problemOf(error));
    }
}

export const canShareScreen = () =>
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getDisplayMedia);

/** Firefox and Safari have no choice of speakers on every version. */
export const canChooseSpeaker = () =>
    typeof HTMLMediaElement !== 'undefined' &&
    'setSinkId' in HTMLMediaElement.prototype;
