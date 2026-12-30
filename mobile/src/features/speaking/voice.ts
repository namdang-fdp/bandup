import { createAudioPlayer } from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import type { Say } from '../../../../frontend/src/features/speaking/room/protocol';

export type Speech = { stop: () => void };

/**
 * Speaks one line and calls `onDone` once at its end. Without a voice the line takes as long as
 * reading it would.
 */
export function speak(line: Say, onDone: () => void): Speech {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let over = false;
    let release = () => {};
    const end = () => {
        over = true;
        clearTimeout(timer);
        release();
    };
    const wait = (seconds: number) => {
        clearTimeout(timer);
        timer = setTimeout(() => {
            end();
            onDone();
        }, seconds * 1000);
    };
    if (line.audio === null) {
        wait(line.seconds);
        return { stop: end };
    }
    const file = new File(Paths.cache, `line-${Date.now()}.mp3`);
    file.write(line.audio, { encoding: 'base64' });
    const player = createAudioPlayer(file.uri);
    release = () => {
        player.remove();
        if (file.exists) file.delete();
    };
    player.addListener('playbackStatusUpdate', ({ didJustFinish }) => {
        if (over || !didJustFinish) return;
        end();
        onDone();
    });
    player.play();
    // A phone that cannot play it never says that it is done.
    wait(line.seconds + 3);
    return { stop: end };
}
