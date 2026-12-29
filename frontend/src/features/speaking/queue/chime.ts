let context: AudioContext | null = null;

/** Two rising notes, made on the spot. Silent until the learner has clicked somewhere. */
export function chime() {
    context ??= new AudioContext();
    void context.resume();
    [659.25, 987.77].forEach((pitch, i) => {
        const at = context!.currentTime + i * 0.2;
        const tone = context!.createOscillator();
        const loud = context!.createGain();
        tone.frequency.value = pitch;
        loud.gain.setValueAtTime(0, at);
        loud.gain.linearRampToValueAtTime(0.14, at + 0.02);
        loud.gain.exponentialRampToValueAtTime(0.0001, at + 1.3);
        tone.connect(loud).connect(context!.destination);
        tone.start(at);
        tone.stop(at + 1.4);
    });
}

export const canAlert = () => 'Notification' in window;

/** Asked for in a click only. False when the learner or the browser says no. */
export const askToAlert = async () =>
    canAlert() && (await Notification.requestPermission()) === 'granted';

/** Outside of the page. Phones only allow this to a service worker, so they stay silent. */
export function alert(title: string, body: string, onClick: () => void) {
    if (!canAlert() || Notification.permission !== 'granted') return;
    try {
        const shown = new Notification(title, {
            body,
            // Several tabs say it once.
            tag: 'speaking-queue',
        });
        shown.onclick = () => {
            window.focus();
            onClick();
            shown.close();
        };
    } catch {
        // The bar and the sound are still there.
    }
}
