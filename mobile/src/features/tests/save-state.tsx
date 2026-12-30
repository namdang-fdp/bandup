import { StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';
import { Button } from '~/components/button';
import { CloudCheck, CloudOff, CloudUpload } from '~/components/icons';
import { Text } from '~/components/text';
import { useErrorMessage } from '~/lib/api/use-error-message';
import { colors, space } from '~/theme';
import type { Saving } from './use-drafts';

/** Whether the server has every answer. */
export function SaveState({ state }: Pick<Saving, 'state'>) {
    const t = useTranslations('practice.attempt');
    const soon = state === 'saving' || state === 'waiting';
    const Icon = state === 'saved' ? CloudCheck : soon ? CloudUpload : CloudOff;
    return (
        <View
            accessible
            accessibilityLabel={t(
                state === 'saved' ? 'saved' : soon ? 'saving' : 'unsaved',
            )}
            testID={state === 'saved' ? 'all-saved' : 'not-saved'}
        >
            <Icon
                size={22}
                color={
                    state === 'saved' ? colors.success : colors.mutedForeground
                }
            />
        </View>
    );
}

/** Says that answers wait on this phone, when that will not pass in a moment. */
export function Unsaved({ state, pending, error, durable, retry }: Saving) {
    const t = useTranslations('practice.attempt');
    const app = useTranslations('app.study');
    const message = useErrorMessage();
    const count = pending.size;
    const text =
        count && state === 'offline'
            ? t('offline', { count })
            : count && state === 'failed'
              ? t('failed', { count, reason: message(error) })
              : !durable && app('notDurable');
    if (!text) return null;
    return (
        <View accessibilityLiveRegion="polite" style={styles.notice}>
            <Text variant="caption" style={styles.text}>
                {text}
            </Text>
            {state === 'failed' && (
                <Button variant="link" onPress={() => void retry()}>
                    {t('retry')}
                </Button>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    notice: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: space(2),
        paddingHorizontal: space(5),
        paddingVertical: space(2),
        backgroundColor: colors.warningSoft,
    },
    text: { flexGrow: 1, flexShrink: 1, flexBasis: 200 },
});
