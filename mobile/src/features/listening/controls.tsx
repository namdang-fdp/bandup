import { StyleSheet, View } from 'react-native';
import { useFormatter, useTranslations } from 'use-intl';
import { Button } from '~/components/button';
import { Segments } from '~/components/choices';
import { IconButton } from '~/components/icon-button';
import {
    Pause,
    Play,
    RotateCcw,
    SkipBack,
    SkipForward,
} from '~/components/icons';
import { Text } from '~/components/text';
import { space } from '~/theme';
import type { SentencePlayer } from './use-sentence-player';

const rates = [0.75, 1, 1.25];

/** Plays, repeats and changes sentence. `onPrevious` and `onNext` are missing at either end. */
export function SentenceControls({
    player: { playing, broken, retry, play, toggle, rate, changeRate },
    disabled,
    onPrevious,
    onNext,
}: {
    player: SentencePlayer;
    disabled?: boolean;
    onPrevious?: () => void;
    onNext?: () => void;
}) {
    const t = useTranslations('practice.player');
    const audio = useTranslations('practice.audio');
    const format = useFormatter();
    return (
        <View style={styles.controls}>
            <View style={styles.buttons}>
                <IconButton
                    icon={SkipBack}
                    label={t('previous')}
                    disabled={disabled || !onPrevious}
                    onPress={() => onPrevious?.()}
                />
                <IconButton
                    icon={RotateCcw}
                    label={t('replay')}
                    disabled={disabled}
                    onPress={() => play()}
                />
                <IconButton
                    main
                    icon={playing ? Pause : Play}
                    label={audio(playing ? 'pause' : 'play')}
                    disabled={disabled}
                    onPress={toggle}
                    testID="play"
                />
                <IconButton
                    icon={SkipForward}
                    label={t('next')}
                    disabled={disabled || !onNext}
                    onPress={() => onNext?.()}
                />
            </View>
            <Segments
                label={audio('speed')}
                value={String(rate)}
                onChange={(value) => changeRate(Number(value))}
                items={rates.map((value) => ({
                    value: String(value),
                    text: `${format.number(value)}×`,
                }))}
            />
            {broken && (
                <View style={styles.broken} accessibilityRole="alert">
                    <Text variant="strong" color="destructive">
                        {t('broken')}
                    </Text>
                    <Button variant="link" onPress={() => void retry()}>
                        {audio('retry')}
                    </Button>
                </View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    controls: { gap: space(3) },
    buttons: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: space(4),
    },
    broken: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
});
