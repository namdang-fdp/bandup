import { useEffect, useState } from 'react';
import { Keyboard } from 'react-native';

/** Whether the keyboard takes half of the screen, so that what can wait makes room. */
export function useKeyboardShown() {
    const [shown, setShown] = useState(false);
    useEffect(() => {
        const events = [
            Keyboard.addListener('keyboardDidShow', () => setShown(true)),
            Keyboard.addListener('keyboardDidHide', () => setShown(false)),
        ];
        return () => events.forEach((event) => event.remove());
    }, []);
    return shown;
}
