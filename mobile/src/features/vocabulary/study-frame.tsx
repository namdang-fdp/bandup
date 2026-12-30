import { router } from 'expo-router';
import type { ReactNode } from 'react';
import {
    KeyboardAvoidingView,
    Pressable,
    ScrollView,
    StyleSheet,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';
import { Button } from '~/components/button';
import { CloudCheck, CloudOff, CloudUpload, X } from '~/components/icons';
import { ProgressBar } from '~/components/progress-bar';
import { Text } from '~/components/text';
import { useErrorMessage } from '~/lib/api/use-error-message';
import { colors, radius, space, touch } from '~/theme';
import { useAnswerQueue, type AnswerQueue } from './queue-provider';

/** What is around the questions: the way out, how far it is, and whether the answers are saved. */
export function StudyFrame({
    exit,
    progress,
    aside,
    children,
    foot,
}: {
    /** What the cross says to a screen reader. */
    exit: string;
    progress?: { done: number; total: number };
    /** At the right of the top, before the state of the answers. */
    aside?: ReactNode;
    children: ReactNode;
    /** Stays in reach of the thumb while the rest scrolls. */
    foot?: ReactNode;
}) {
    const t = useTranslations('vocabulary.study');
    const queue = useAnswerQueue();
    const { top, bottom } = useSafeAreaInsets();
    return (
        <KeyboardAvoidingView behavior="padding" style={styles.page}>
            <View style={[styles.bar, { paddingTop: top + space(1) }]}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={exit}
                    onPress={() => router.back()}
                    testID="exit"
                    style={styles.exit}
                >
                    <X size={26} color={colors.foreground} />
                </Pressable>
                {progress ? (
                    <View
                        accessible
                        accessibilityRole="progressbar"
                        accessibilityLabel={t('progress')}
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
                <Saved queue={queue} />
            </View>
            <ScrollView
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.content}
            >
                <Notice queue={queue} />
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

function Saved({ queue: { state, pending } }: { queue: AnswerQueue }) {
    const t = useTranslations('vocabulary.study');
    const saved = !pending.length;
    const Icon = saved
        ? CloudCheck
        : state === 'saving' || state === 'waiting'
          ? CloudUpload
          : CloudOff;
    return (
        <View
            accessible
            accessibilityLabel={t(
                saved ? 'saved' : state === 'saving' ? 'saving' : 'waiting',
            )}
            style={styles.saved}
        >
            <Icon
                size={22}
                color={saved ? colors.success : colors.mutedForeground}
            />
        </View>
    );
}

/** Says that answers wait on this phone, when that will not pass in a moment. */
function Notice({
    queue: { state, pending, error, durable, retry },
}: {
    queue: AnswerQueue;
}) {
    const t = useTranslations('vocabulary.study');
    const app = useTranslations('app.study');
    const message = useErrorMessage();
    const count = pending.length;
    const text =
        state === 'offline' || state === 'failed'
            ? t(state, { count })
            : state === 'refused'
              ? t(state, { count, reason: message(error) })
              : !durable && app('notDurable');
    if (!text) return null;
    return (
        <View accessibilityLiveRegion="polite" style={styles.notice}>
            <Text variant="caption">{text}</Text>
            {state === 'refused' && (
                <Button variant="plain" onPress={() => void retry()}>
                    {t('retry')}
                </Button>
            )}
        </View>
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
    saved: { width: 36, alignItems: 'center' },
    content: { flexGrow: 1, gap: space(5), padding: space(5) },
    foot: {
        gap: space(3),
        paddingHorizontal: space(5),
        paddingTop: space(3),
        backgroundColor: colors.background,
    },
    notice: {
        gap: space(3),
        padding: space(4),
        borderRadius: radius.md,
        backgroundColor: colors.warningSoft,
    },
});
