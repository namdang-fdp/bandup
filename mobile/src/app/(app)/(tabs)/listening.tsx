import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';
import { clipNames } from '../../../../../frontend/src/features/practice/utils/clip-names';
import { Button } from '~/components/button';
import { Chips } from '~/components/choices';
import { Headphones, Mic, PencilLine } from '~/components/icons';
import { Empty, Load } from '~/components/load';
import { Panel } from '~/components/panel';
import { Text } from '~/components/text';
import type { Clip, ClipFilter } from '~/features/listening/api';
import { clock } from '~/features/listening/clock';
import { useClips } from '~/features/listening/hooks';
import { usePartName } from '~/lib/use-part-name';
import { useRefresh } from '~/lib/use-refresh';
import { colors, radius, space } from '~/theme';

/** Tests have no topic and no level, so one choice drops the other. */
const topics = ['IDIOM', 'GRAMMAR'] as const;
const exams = ['VSTEP', 'IELTS'] as const;
const levels = ['A2', 'B1', 'B2', 'C1'] as const;
type Kind = (typeof topics)[number] | (typeof exams)[number];

const filterOf = (kind: Kind | null, level: string | null): ClipFilter => {
    const source = exams.find((one) => one === kind);
    return source
        ? { source }
        : { topic: kind ?? undefined, level: level ?? undefined };
};

/** Short lessons and the listening parts of tests, to practise sentence by sentence. */
export default function ListeningPage() {
    const t = useTranslations('practice.library');
    const content = useTranslations('content');
    const { top } = useSafeAreaInsets();
    const [kind, setKind] = useState<Kind | null>(null);
    const [level, setLevel] = useState<string | null>(null);
    const filter = filterOf(kind, level);
    const clips = useClips(filter);
    const refresh = useRefresh(clips.refetch);
    const filtered = Object.values(filter).some(Boolean);
    return (
        <View style={[styles.page, { paddingTop: top + space(4) }]}>
            <View style={styles.head}>
                <Text variant="h2">{t('title')}</Text>
                <Chips
                    label={t('kind')}
                    value={kind}
                    onChange={setKind}
                    items={[
                        { value: null, text: t('all') },
                        ...topics.map((value) => ({
                            value,
                            text: t(`topic.${value}`),
                        })),
                        ...exams.map((value) => ({
                            value,
                            text: t('exam', { exam: value }),
                        })),
                    ]}
                />
                {!filter.source && (
                    <Chips
                        label={t('level')}
                        value={level}
                        onChange={setLevel}
                        items={[
                            { value: null, text: t('allLevels') },
                            ...levels.map((value) => ({ value, text: value })),
                        ]}
                    />
                )}
            </View>
            <Load query={clips}>
                {({ pages }) => (
                    <FlatList
                        data={pages.flatMap(({ data }) => data)}
                        keyExtractor={({ id }) => id}
                        refreshControl={refresh}
                        contentContainerStyle={styles.list}
                        onEndReached={() => {
                            if (clips.hasNextPage && !clips.isFetching)
                                void clips.fetchNextPage();
                        }}
                        ListFooterComponent={
                            clips.isFetchingNextPage ? (
                                <ActivityIndicator color={colors.primary} />
                            ) : clips.isFetchNextPageError ? (
                                <Button
                                    variant="secondary"
                                    onPress={() => void clips.fetchNextPage()}
                                >
                                    {content('retry')}
                                </Button>
                            ) : undefined
                        }
                        ListEmptyComponent={
                            filtered ? (
                                <Empty title={t('noMatch')}>
                                    <Button
                                        onPress={() => {
                                            setKind(null);
                                            setLevel(null);
                                        }}
                                    >
                                        {content('list.clear')}
                                    </Button>
                                </Empty>
                            ) : (
                                <Empty
                                    title={t('emptyTitle')}
                                    text={t('emptyText')}
                                />
                            )
                        }
                        renderItem={({ item }) => <ClipCard clip={item} />}
                    />
                )}
            </Load>
        </View>
    );
}

/** One clip, with both ways to practise it. */
function ClipCard({ clip }: { clip: Clip }) {
    const t = useTranslations('practice.library');
    const partName = usePartName();
    const { title, from } = clipNames(clip, partName);
    const name = title ?? t('untitled');
    const topic =
        clip.topic && t.has(`topic.${clip.topic as 'FILM'}`)
            ? t(`topic.${clip.topic as 'FILM'}`)
            : undefined;
    const total = clip.sentenceCount;
    return (
        <Panel>
            <View style={styles.clip}>
                {clip.posterUrl ? (
                    <Image source={clip.posterUrl} style={styles.poster} />
                ) : (
                    <View style={[styles.poster, styles.noPoster]}>
                        <Headphones size={28} color={colors.skillListening} />
                    </View>
                )}
                <View style={styles.words}>
                    <Text variant="strong">{name}</Text>
                    <Text variant="caption" color="mutedForeground">
                        {[
                            from ??
                                [clip.level, topic].filter(Boolean).join(' · '),
                            clip.durationMs !== null && clock(clip.durationMs),
                        ]
                            .filter(Boolean)
                            .join(' · ')}
                    </Text>
                </View>
            </View>
            <View style={styles.ways}>
                {(
                    [
                        ['dictation', PencilLine, clip.dictationDone],
                        ['shadowing', Mic, clip.shadowingDone],
                    ] as const
                ).map(([mode, icon, done]) => (
                    <View key={mode} style={styles.way}>
                        <Button
                            variant="secondary"
                            icon={icon}
                            onPress={() =>
                                router.push({
                                    pathname: '/clip/[id]/[mode]',
                                    params: { id: clip.id, mode },
                                })
                            }
                            testID={mode}
                        >
                            {t(mode)}
                        </Button>
                        {done > 0 && (
                            <Text
                                variant="caption"
                                color="mutedForeground"
                                center
                            >
                                {t('sentences', { done, total })}
                            </Text>
                        )}
                    </View>
                ))}
            </View>
        </Panel>
    );
}

const styles = StyleSheet.create({
    page: { flex: 1, gap: space(3) },
    head: { gap: space(3), paddingHorizontal: space(5) },
    list: {
        flexGrow: 1,
        gap: space(3),
        paddingHorizontal: space(5),
        paddingBottom: space(8),
    },
    clip: { flexDirection: 'row', alignItems: 'center', gap: space(3) },
    poster: { width: 88, height: 60, borderRadius: radius.md },
    noPoster: {
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.skillListeningSoft,
    },
    words: { flex: 1, gap: 2 },
    ways: { flexDirection: 'row', gap: space(3) },
    way: { flex: 1, gap: space(1) },
});
