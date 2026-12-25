import { useQuery } from '@tanstack/react-query';
import { levelsOf, step } from '../utils/recording';

/** One sentence in the recording of a clip, in seconds. */
export type ModelSound = {
    clipId: string;
    url: string;
    durationMs: number | null;
    start: number;
    end: number;
};

/** A longer recording is too much to load and decode on a phone, only for a picture. */
const longest = 180_000;

/** How loud the sentence is that has to be repeated. Undefined while unknown, or for good. */
export function useModelLevels(
    { clipId, url, durationMs, start, end }: ModelSound,
    wanted: boolean,
) {
    const { data } = useQuery({
        queryKey: ['practice', 'listening', clipId, 'levels'],
        queryFn: async () => {
            const file = await (await fetch(url)).arrayBuffer();
            // Decoded straight to a low rate: enough for a picture, and little memory.
            const context = new OfflineAudioContext(1, 1, 8000);
            const sound = await context.decodeAudioData(file);
            return levelsOf(sound.getChannelData(0), sound.sampleRate);
        },
        enabled: wanted && durationMs !== null && durationMs <= longest,
        // The page works without it.
        retry: false,
        staleTime: Infinity,
        gcTime: 0,
        refetchOnReconnect: false,
    });
    return data?.slice(Math.floor(start / step), Math.ceil(end / step));
}
