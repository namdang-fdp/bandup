import { useEvent } from 'expo';
import { StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';
import { Button } from '~/components/button';
import { IconButton } from '~/components/icon-button';
import { Pause, Play, RotateCcw } from '~/components/icons';
import { ProgressBar } from '~/components/progress-bar';
import { Text } from '~/components/text';
import { space } from '~/theme';
import { clock } from './clock';
import { useSentencePlayer } from './use-sentence-player';

const whole = [{ startMs: null, endMs: null }];

/** A recording nobody marked the sentences of, to play from the start to the end. */
export function WholePlayer({
    url,
    label,
    disabled,
    renew,
}: {
    url: string;
    label: string;
    disabled: boolean;
    renew: () => Promise<unknown>;
}) {
    const t = useTranslations('practice.audio');
    const { player, playing, toggle, broken, retry } = useSentencePlayer({
        url,
        sentences: whole,
        index: 0,
        renew,
    });
    const time = useEvent(player, 'timeUpdate')?.currentTime ?? 0;
    const length = player.duration || 0;
    return (
        <View style={styles.player}>
            <View style={styles.line}>
                <IconButton
                    icon={playing ? Pause : Play}
                    label={`${t(playing ? 'pause' : 'play')}: ${label}`}
                    onPress={toggle}
                    disabled={disabled}
                />
                <IconButton
                    icon={RotateCcw}
                    label={t('back')}
                    onPress={() => player.seekBy(-5)}
                    disabled={disabled}
                />
                <View style={styles.time}>
                    <ProgressBar share={length ? time / length : 0} />
                    <Text variant="caption" color="mutedForeground">
                        {clock(time * 1000)} / {clock(length * 1000)}
                    </Text>
                </View>
            </View>
            {broken && (
                <Button variant="link" onPress={() => void retry()}>
                    {`${t('broken')} ${t('retry')}`}
                </Button>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    player: { gap: space(2) },
    line: { flexDirection: 'row', alignItems: 'center', gap: space(3) },
    time: { flex: 1, gap: space(1.5) },
});
