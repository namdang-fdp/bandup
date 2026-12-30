import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { useFormatter, useTranslations } from 'use-intl';
import { ApiError } from '../../../../../frontend/src/lib/api/errors';
import { topicOf } from '../../../../../frontend/src/features/speaking/utils/topic';
import { Button } from '~/components/button';
import { Options, Segments } from '~/components/choices';
import { FormError } from '~/components/form-error';
import { Mic } from '~/components/icons';
import { Empty, Failure, Load } from '~/components/load';
import { Panel } from '~/components/panel';
import { Row } from '~/components/row';
import { Screen } from '~/components/screen';
import { Text } from '~/components/text';
import type { SessionSummary, StartSession } from '~/features/speaking/api';
import { Portrait } from '~/features/speaking/examiner';
import {
    isOpen,
    openRoom,
    useExaminers,
    useRoomOpen,
    useSessions,
    useSpeakingTest,
    useSpeakingTests,
    useSpeakingUses,
    useStartSession,
} from '~/features/speaking/hooks';
import { useProfile } from '~/features/identity/hooks';
import { useErrorMessage } from '~/lib/api/use-error-message';
import { serverUrl } from '~/lib/config';
import { usePartName } from '~/lib/use-part-name';
import { useRefresh } from '~/lib/use-refresh';
import { colors, radius, space, touch } from '~/theme';

/** What to talk about and with whom, then the room. The sessions before this one stand below. */
export default function SpeakingPage() {
    const t = useTranslations('speaking.setup');
    const tests = useSpeakingTests();
    const uses = useSpeakingUses();
    const [size, setSize] = useState(10);
    const sessions = useSessions(size);
    const goal = useProfile().data?.targetExam;
    const refresh = useRefresh(() =>
        Promise.all([tests.refetch(), uses.refetch(), sessions.refetch()]),
    );
    return (
        <Screen edges={['bottom']} refresh={refresh}>
            <Load query={tests}>
                {(tests) =>
                    tests.length ? (
                        <Setup
                            tests={[...tests].sort(
                                // The exam of the learner first.
                                (a, b) =>
                                    Number(b.examCode === goal) -
                                    Number(a.examCode === goal),
                            )}
                        />
                    ) : (
                        <Empty
                            face="wow"
                            title={t('emptyTitle')}
                            text={t('emptyText')}
                        />
                    )
                }
            </Load>
            {sessions.isError && !sessions.data && (
                <Failure
                    error={sessions.error}
                    onRetry={() => void sessions.refetch()}
                    busy={sessions.isFetching}
                />
            )}
            <History
                sessions={sessions.data?.data ?? []}
                more={
                    !!sessions.data &&
                    sessions.data.meta.total > sessions.data.data.length &&
                    size < 100
                }
                onMore={() => setSize(size + 10)}
            />
        </Screen>
    );
}

type Tests = NonNullable<ReturnType<typeof useSpeakingTests>['data']>;

function Setup({ tests }: { tests: Tests }) {
    const t = useTranslations('speaking.setup');
    const message = useErrorMessage();
    const partName = usePartName();
    const [testId, setTestId] = useState(tests[0].id);
    const [mode, setMode] = useState<StartSession['mode']>('PRACTICE');
    /** Empty for the whole test. */
    const [sectionId, setSectionId] = useState('');
    const [wanted, setWanted] = useState<string | null>();
    const { data: test, error: testError } = useSpeakingTest(testId);
    const { data: examiners = [] } = useExaminers();
    const open = useRoomOpen('/speaking');
    const uses = useSpeakingUses();
    const start = useStartSession();
    const parts = test?.sections.filter(({ skill }) => skill === 'SPEAKING');
    const examinerId =
        wanted === undefined ? (examiners[0]?.id ?? null) : wanted;

    if (open === false)
        return <Note title={t('closedTitle')} text={t('closedText')} />;
    if (uses.known && uses.status !== 'AVAILABLE')
        return <NoUses uses={uses} />;

    const running =
        start.error instanceof ApiError &&
        start.error.code === 'SPEAKING_RUNNING'
            ? (start.error.details as { sessionId?: string } | undefined)
                  ?.sessionId
            : undefined;
    const enter = () => {
        // A plan with trials has one part to try.
        const part = sectionId || (uses.trying ? parts?.[0]?.id : undefined);
        start.mutate({
            testId,
            sectionIds: part ? [part] : null,
            mode,
            examinerId,
            voice: null,
            room: null,
        });
    };
    return (
        <>
            <Text variant="h3">{t('step.topic')}</Text>
            <Options
                label={t('test')}
                value={testId}
                onChange={(id) => {
                    setTestId(id);
                    setSectionId('');
                }}
                items={tests.map(({ id, title, examCode }) => ({
                    value: id,
                    text: topicOf(title),
                    hint: examCode,
                }))}
            />
            {!!parts && parts.length > 1 && (
                <>
                    <Text variant="h3">{t('parts')}</Text>
                    <Options
                        label={t('parts')}
                        value={sectionId || (uses.trying ? parts[0].id : '')}
                        onChange={setSectionId}
                        items={[
                            ...(uses.trying
                                ? []
                                : [{ value: '', text: t('allParts') }]),
                            ...parts.map(({ id, partCode }) => ({
                                value: id,
                                text: partName(partCode),
                            })),
                        ]}
                    />
                </>
            )}
            <Text variant="h3">{t('mode')}</Text>
            <Segments
                label={t('mode')}
                value={mode}
                onChange={setMode}
                items={[
                    { value: 'PRACTICE', text: t('practice') },
                    { value: 'EXAM', text: t('exam') },
                ]}
            />
            <Text color="mutedForeground">
                {t(mode === 'PRACTICE' ? 'practiceText' : 'examText')}
            </Text>
            {examiners.length > 1 && (
                <>
                    <Text variant="h3">{t('step.examiner')}</Text>
                    <View
                        style={styles.people}
                        accessibilityRole="radiogroup"
                        accessibilityLabel={t('examiner')}
                    >
                        {examiners.map(({ id, name, portraitUrl }) => {
                            const checked = id === examinerId;
                            return (
                                <Pressable
                                    key={id}
                                    accessibilityRole="radio"
                                    accessibilityLabel={name}
                                    accessibilityState={{ checked }}
                                    onPress={() => setWanted(id)}
                                    style={[
                                        styles.person,
                                        checked && styles.chosen,
                                    ]}
                                >
                                    <Portrait url={portraitUrl} size={72} />
                                    <Text variant="label" center>
                                        {name}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </View>
                </>
            )}
            <Text variant="caption" color="mutedForeground">
                {t.rich('privacy', {
                    link: (words) => (
                        <Text
                            key="link"
                            variant="caption"
                            color="brandText"
                            accessibilityRole="link"
                            onPress={() =>
                                void Linking.openURL(`${serverUrl}/privacy`)
                            }
                        >
                            {words}
                        </Text>
                    ),
                })}
            </Text>
            {uses.trying && (
                <Text variant="strong">{t('left', { count: uses.left })}</Text>
            )}
            {running ? (
                <Note title={t('runningTitle')}>
                    <Button
                        variant="secondary"
                        onPress={() => openRoom(running)}
                        testID="go-back-in"
                    >
                        {t('runningBack')}
                    </Button>
                </Note>
            ) : (
                <FormError>
                    {start.error
                        ? start.error instanceof ApiError &&
                          start.error.code === 'FREE_AI_SOLD_OUT'
                            ? t('soldOut')
                            : message(start.error)
                        : (testError ?? uses.error)
                          ? message(testError ?? uses.error)
                          : undefined}
                </FormError>
            )}
            <Button
                icon={Mic}
                busy={start.isPending}
                disabled={!test || !uses.known}
                onPress={enter}
                testID="enter"
            >
                {t('enter')}
            </Button>
        </>
    );
}

/** Why no session can begin now. Nothing here leads to a plan: Google Play does not allow it. */
function NoUses({ uses }: { uses: ReturnType<typeof useSpeakingUses> }) {
    const t = useTranslations('speaking.setup');
    const format = useFormatter();
    if (uses.status === 'CLAIM_REQUIRED')
        return <Note title={t('claimTitle')} text={t('claimText')} />;
    return (
        <Note
            title={t('usedTitle')}
            text={
                uses.status === 'EXHAUSTED' && uses.resetsAt
                    ? t('usedText', {
                          date: format.dateTime(new Date(uses.resetsAt), {
                              dateStyle: 'short',
                          }),
                      })
                    : t('lockedText')
            }
        />
    );
}

const Note = ({
    title,
    text,
    children,
}: {
    title: string;
    text?: string;
    children?: ReactNode;
}) => (
    <Panel>
        <Text variant="h3">{title}</Text>
        {!!text && <Text color="mutedForeground">{text}</Text>}
        {children}
    </Panel>
);

function History({
    sessions,
    more,
    onMore,
}: {
    sessions: SessionSummary[];
    more: boolean;
    onMore: () => void;
}) {
    const t = useTranslations('speaking.history');
    const format = useFormatter();
    if (!sessions.length) return null;
    return (
        <>
            <Text variant="h3">{t('title')}</Text>
            {sessions.map((session) => {
                const { id, testTitle, examCode, mode, score, grading } =
                    session;
                const live = isOpen(session);
                return (
                    <Row
                        key={id}
                        title={
                            testTitle === null
                                ? t('testRemoved')
                                : topicOf(testTitle)
                        }
                        text={`${examCode} · ${t(`mode.${mode}`)} · ${format.dateTime(new Date(session.createdAt), { dateStyle: 'short' })}`}
                        aside={
                            <Text
                                variant={score === null ? 'caption' : 'strong'}
                                color={
                                    score === null
                                        ? 'mutedForeground'
                                        : 'foreground'
                                }
                            >
                                {score !== null
                                    ? `${score.toFixed(1)}/${session.maxScore}`
                                    : live
                                      ? t('live')
                                      : grading === 'QUEUED'
                                        ? t('grading')
                                        : grading === 'FAILED'
                                          ? t('failed')
                                          : t('silent')}
                            </Text>
                        }
                        onPress={() =>
                            live
                                ? openRoom(id)
                                : router.push({
                                      pathname: '/speaking/[id]',
                                      params: { id },
                                  })
                        }
                        testID="past-session"
                    />
                );
            })}
            {more && (
                <Button variant="link" onPress={onMore}>
                    {t('more')}
                </Button>
            )}
        </>
    );
}

const styles = StyleSheet.create({
    people: { flexDirection: 'row', flexWrap: 'wrap', gap: space(3) },
    person: {
        minWidth: touch * 2,
        alignItems: 'center',
        gap: space(2),
        padding: space(3),
        borderRadius: radius.lg,
        borderWidth: 1.5,
        borderColor: colors.input,
        backgroundColor: colors.card,
    },
    chosen: {
        borderColor: colors.primary,
        backgroundColor: colors.brandSoft,
    },
});
