import { useSyncExternalStore } from 'react';

/** British first, as in the exams. A voice of the device comes before one that sends the text away. */
const rank = ({ lang, localService }: SpeechSynthesisVoice) => {
    const british = /^en[-_]gb/i.test(lang);
    return localService ? (british ? 3 : 2) : british ? 1 : 0;
};

export const bestVoice = (voices: SpeechSynthesisVoice[]) =>
    voices
        .filter(({ lang }) => /^en\b|^en_/i.test(lang))
        .toSorted((a, b) => rank(b) - rank(a))
        .at(0);

/** One for the whole page, because a deck shows up to 500 buttons that need it. */
let voice: SpeechSynthesisVoice | undefined;
const listeners = new Set<() => void>();
const find = () => {
    voice = bestVoice(window.speechSynthesis.getVoices());
    listeners.forEach((listener) => listener());
};

function subscribe(listener: () => void) {
    if (!('speechSynthesis' in window)) return () => {};
    if (!listeners.size) {
        find();
        // Chrome only knows its voices a moment after the page has loaded. Old Safari cannot tell.
        window.speechSynthesis.addEventListener?.('voiceschanged', find);
    }
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
        if (!listeners.size)
            window.speechSynthesis.removeEventListener?.('voiceschanged', find);
    };
}

/** The English voice of this browser, or undefined when it has none. */
export const useVoice = () =>
    useSyncExternalStore(
        subscribe,
        () => voice,
        () => undefined,
    );

/** Ends whatever is being read out. */
export const hush = () => window.speechSynthesis.cancel();

export function speak(text: string, voice: SpeechSynthesisVoice) {
    const words = new SpeechSynthesisUtterance(text);
    words.voice = voice;
    words.lang = voice.lang.replace('_', '-');
    // A second click starts over instead of waiting for the first to end.
    hush();
    window.speechSynthesis.speak(words);
}
