import { Image } from 'expo-image';
import { useRef, useState } from 'react';
import {
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    useWindowDimensions,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFormatter, useTranslations } from 'use-intl';
import { Button } from '~/components/button';
import { IconButton } from '~/components/icon-button';
import { Pause, Play, RotateCcw, X } from '~/components/icons';
import { ProgressBar } from '~/components/progress-bar';
import { Text } from '~/components/text';
import { digits } from '~/lib/server-clock';
import { colors, radius, space, touch } from '~/theme';
import type { PaperMedia } from './api';
import { rates, useAudio } from './use-audio';

type Renew = () => Promise<unknown>;

export function Files({ media, renew }: { media: PaperMedia[]; renew: Renew }) {
    return media.map((file) =>
        file.kind === 'AUDIO' ? (
            <Audio key={file.id} file={file} renew={renew} />
        ) : (
            <Picture key={file.id} url={file.url} renew={renew} />
        ),
    );
}

export function Audio({ file, renew }: { file: PaperMedia; renew: Renew }) {
    const t = useTranslations('practice.audio');
    const format = useFormatter();
    const audio = useAudio(file.id, file.url, renew);
    const { playing, time, length, rate } = audio;
    const next = rates[(rates.indexOf(rate) + 1) % rates.length];
    return (
        <View style={styles.player}>
            <View style={styles.line}>
                <IconButton
                    icon={playing ? Pause : Play}
                    label={t(playing ? 'pause' : 'play')}
                    onPress={audio.toggle}
                    testID={playing ? 'audio-pause' : 'audio-play'}
                />
                <IconButton
                    icon={RotateCcw}
                    label={t('back')}
                    onPress={audio.back}
                />
                <View
                    style={styles.time}
                    accessible
                    accessibilityLabel={t('position')}
                    accessibilityValue={{
                        text: t('at', {
                            minutes: Math.floor(time / 60),
                            seconds: Math.floor(time % 60),
                        }),
                    }}
                >
                    <ProgressBar share={length ? time / length : 0} />
                    <Text variant="caption" color="mutedForeground">
                        {digits(Math.floor(time))}
                        {length > 0 && ` / ${digits(Math.floor(length))}`}
                    </Text>
                </View>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${t('speed')} ${format.number(rate)}`}
                    onPress={() => audio.changeRate(next)}
                    style={styles.rate}
                >
                    <Text variant="label" color="brandText">
                        {`${format.number(rate)}×`}
                    </Text>
                </Pressable>
            </View>
            {audio.broken && (
                <Broken text={t('broken')} onRetry={audio.retry} />
            )}
        </View>
    );
}

function Broken({ text, onRetry }: { text: string; onRetry: Renew }) {
    const t = useTranslations('practice.audio');
    return (
        <View style={styles.broken} accessibilityRole="alert">
            <Text variant="strong" color="destructive">
                {text}
            </Text>
            <Button variant="link" onPress={() => void onRetry()}>
                {t('retry')}
            </Button>
        </View>
    );
}

/** A chart or a map. A tap shows it twice as wide as the phone, to be moved with a finger. */
function Picture({ url, renew }: { url: string; renew: Renew }) {
    const t = useTranslations('app.tests');
    const { width } = useWindowDimensions();
    const { top } = useSafeAreaInsets();
    const [ratio, setRatio] = useState(4 / 3);
    const [large, setLarge] = useState(false);
    const [broken, setBroken] = useState(false);
    const renewed = useRef(0);
    async function retry() {
        renewed.current = Date.now();
        setBroken(false);
        await renew().catch(() => setBroken(true));
    }
    if (broken) return <Broken text={t('pictureBroken')} onRetry={retry} />;
    return (
        <>
            <Pressable
                accessibilityRole="imagebutton"
                accessibilityLabel={t('picture')}
                accessibilityHint={t('enlarge')}
                onPress={() => setLarge(true)}
            >
                <Image
                    source={url}
                    contentFit="contain"
                    onLoad={({ source }) =>
                        source.height && setRatio(source.width / source.height)
                    }
                    onError={() =>
                        Date.now() - renewed.current >= 60_000
                            ? void retry()
                            : setBroken(true)
                    }
                    style={[styles.picture, { aspectRatio: ratio }]}
                />
            </Pressable>
            <Modal
                visible={large}
                statusBarTranslucent
                onRequestClose={() => setLarge(false)}
            >
                <View style={[styles.large, { paddingTop: top + space(2) }]}>
                    <IconButton
                        icon={X}
                        label={t('close')}
                        onPress={() => setLarge(false)}
                    />
                    <ScrollView>
                        <ScrollView horizontal>
                            <Image
                                source={url}
                                accessibilityLabel={t('picture')}
                                style={{ width: width * 2, aspectRatio: ratio }}
                            />
                        </ScrollView>
                    </ScrollView>
                </View>
            </Modal>
        </>
    );
}

const styles = StyleSheet.create({
    player: { gap: space(1) },
    line: { flexDirection: 'row', alignItems: 'center', gap: space(3) },
    time: { flex: 1, gap: space(1.5) },
    rate: {
        minWidth: touch,
        minHeight: touch,
        alignItems: 'center',
        justifyContent: 'center',
    },
    broken: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
    picture: {
        width: '100%',
        borderRadius: radius.sm,
        backgroundColor: colors.card,
    },
    large: {
        flex: 1,
        gap: space(3),
        padding: space(3),
        backgroundColor: colors.background,
    },
});
