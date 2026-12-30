import { useRef, useState, type ComponentRef } from 'react';
import type { View } from 'react-native';

/** How far below the top of the window a page starts, which KeyboardAvoidingView does not find out. */
export function useKeyboardOffset() {
    const ref = useRef<ComponentRef<typeof View>>(null);
    const [offset, setOffset] = useState(0);
    return {
        offset,
        page: {
            ref,
            onLayout: () =>
                ref.current?.measureInWindow((_, top) => setOffset(top || 0)),
        },
    };
}
