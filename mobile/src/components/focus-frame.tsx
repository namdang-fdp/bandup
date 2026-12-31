import { router } from 'expo-router';
import type { ReactNode, Ref } from 'react';
import {
    KeyboardAvoidingView,
    Pressable,
    ScrollView,
    StyleSheet,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, space, touch } from '~/theme';
import { X } from './icons';
import { ProgressBar } from './progress-bar';

/** A page for one task, without tabs or a title: the way out, how far it is, and the task. */
export function FocusFrame({
    exit,
    onExit = router.back,
    progress,
    aside,
    children,
    foot,
    scroll,
}: {
    /** What the cross says to a screen reader. */
    exit: string;
    onExit?: () => void;
    progress?: { label: string; done: number; total: number };
    /** At the right of the top. */
    aside?: ReactNode;
    children: ReactNode;
    /** Stays in reach of the thumb while the rest scrolls. */
    foot?: ReactNode;
    scroll?: Ref<React.ComponentRef<typeof ScrollView>>;
}) {
    const { top, bottom } = useSafeAreaInsets();
    return (
        <KeyboardAvoidingView behavior="padding" style={styles.page}>
            <View style={[styles.bar, { paddingTop: top + space(1) }]}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={exit}
                    onPress={onExit}
                    testID="exit"
                    style={styles.exit}
                >
                    <X size={26} color={colors.foreground} />
                </Pressable>
                {progress ? (
                    <View
                        accessible
                        accessibilityRole="progressbar"
                        accessibilityLabel={progress.label}
                        accessibilityValue={{
                            min: 0,
                            max: progress.total,
                            now: progress.done,
                        }}
                        style={styles.progress}
                    >
                        <ProgressBar share={progress.done / progress.total} />
                    </View>
                ) : (
                    <View style={styles.progress} />
                )}
                {aside}
            </View>
            <ScrollView
                ref={scroll}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.content}
            >
                {children}
            </ScrollView>
            {foot && (
                <View
                    style={[styles.foot, { paddingBottom: bottom + space(3) }]}
                >
                    {foot}
                </View>
            )}
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    page: { flex: 1, backgroundColor: colors.background },
    bar: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: space(2),
        paddingHorizontal: space(3),
        paddingBottom: space(1),
    },
    exit: {
        width: touch,
        height: touch,
        alignItems: 'center',
        justifyContent: 'center',
    },
    progress: { flex: 1 },
    content: { flexGrow: 1, gap: space(5), padding: space(5) },
    foot: {
        gap: space(3),
        paddingHorizontal: space(5),
        paddingTop: space(3),
        backgroundColor: colors.background,
    },
});
