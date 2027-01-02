import { useEffect } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { createStore, useStore } from '~/lib/store';
import { colors, radius, shadow, space } from '~/theme';
import { Text } from './text';

type Message = { title: string; text?: string; failed?: boolean };
const shown = createStore<Message | null>(null);

/** A short note at the top that leaves by itself. */
export const toast = (message: Message) => shown.set(message);

export function Toaster() {
    const message = useStore(shown);
    const { top } = useSafeAreaInsets();
    useEffect(() => {
        if (!message) return;
        AccessibilityInfo.announceForAccessibility(
            [message.title, message.text].filter(Boolean).join('. '),
        );
        const timer = setTimeout(() => shown.set(null), 4000);
        return () => clearTimeout(timer);
    }, [message]);
    if (!message) return null;
    return (
        <View pointerEvents="none" style={[styles.toast, { top: top + 8 }]}>
            <Text
                variant="strong"
                color={message.failed ? 'destructive' : 'success'}
            >
                {message.title}
            </Text>
            {!!message.text && <Text variant="caption">{message.text}</Text>}
        </View>
    );
}

const styles = StyleSheet.create({
    toast: {
        position: 'absolute',
        left: space(4),
        right: space(4),
        padding: space(4),
        gap: space(1),
        borderRadius: radius.md,
        backgroundColor: colors.card,
        borderWidth: 1,
        borderColor: colors.border,
        ...shadow.raised,
    },
});
