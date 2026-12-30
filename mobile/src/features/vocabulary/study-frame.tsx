import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';
import { Button } from '~/components/button';
import { FocusFrame } from '~/components/focus-frame';
import { CloudCheck, CloudOff, CloudUpload } from '~/components/icons';
import { Text } from '~/components/text';
import { useErrorMessage } from '~/lib/api/use-error-message';
import { colors, radius, space } from '~/theme';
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
    return (
        <FocusFrame
            exit={exit}
            progress={progress && { label: t('progress'), ...progress }}
            aside={
                <>
                    {aside}
                    <Saved queue={queue} />
                </>
            }
            foot={foot}
        >
            <Notice queue={queue} />
            {children}
        </FocusFrame>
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
    saved: { width: 36, alignItems: 'center' },
    notice: {
        gap: space(3),
        padding: space(4),
        borderRadius: radius.md,
        backgroundColor: colors.warningSoft,
    },
});
