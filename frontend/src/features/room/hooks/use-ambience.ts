import { useEffect } from 'react';
import { Ambience, noises } from '../live/ambience';
import { useRoomPreferences } from '../stores/room-preferences';

let ambience: Ambience | null = null;
/** One for the tab: sounds go on while the learner opens other pages. */
export const getAmbience = () => (ambience ??= new Ambience());

/** Plays what the learner chose for as long as they study. */
export function useAmbience(studying: boolean) {
    const volumes = useRoomPreferences((preferences) => preferences.volumes);
    useEffect(() => {
        if (!studying) return;
        // After a reload the browser stays silent until the first click, then this sound is due.
        const play = () =>
            noises.forEach((noise) => getAmbience().set(noise, volumes[noise]));
        if (navigator.userActivation?.hasBeenActive ?? true) {
            play();
            return;
        }
        window.addEventListener('pointerdown', play, { once: true });
        window.addEventListener('keydown', play, { once: true });
        return () => {
            window.removeEventListener('pointerdown', play);
            window.removeEventListener('keydown', play);
        };
    }, [studying, volumes]);
    useEffect(() => {
        if (!studying) return;
        return () => {
            ambience?.close();
            ambience = null;
        };
    }, [studying]);
}
