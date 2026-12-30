import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';
import { Button } from '~/components/button';
import { FormError } from '~/components/form-error';
import { Empty, Load } from '~/components/load';
import { Screen } from '~/components/screen';
import type { Attempt } from '~/features/tests/api';
import { again, useAttempt, usePaper, useStart } from '~/features/tests/hooks';
import { Taking } from '~/features/tests/taking';
import { useErrorMessage } from '~/lib/api/use-error-message';
import { space } from '~/theme';

/** An attempt that is open. One that is over leads to its result. */
export default function AttemptPage() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const attempt = useAttempt(id);
    const paper = usePaper(id);
    // Another device may have gone on with it, so what is remembered only counts without a network.
    const current = attempt.isFetchedAfterMount ? attempt.data : undefined;
    return (
        <Load
            query={{
                ...attempt,
                data: current,
                refetch: () => {
                    void attempt.refetch();
                    if (paper.error) void paper.refetch();
                },
            }}
        >
            {(attempt) =>
                // A mock exam goes on where it was begun, with its own clock for each part.
                attempt.mode === 'MOCK_EXAM' ? (
                    <Redirect href="/tests" />
                ) : attempt.status === 'ABANDONED' ? (
                    <Abandoned attempt={attempt} />
                ) : attempt.status !== 'IN_PROGRESS' ? (
                    <Redirect href={`/attempt/${id}/result`} />
                ) : (
                    <Load query={paper}>
                        {(data) => (
                            <Taking
                                attempt={attempt}
                                paper={data}
                                renew={() =>
                                    paper.refetch({ throwOnError: true })
                                }
                            />
                        )}
                    </Load>
                )
            }
        </Load>
    );
}

function Abandoned({ attempt }: { attempt: Attempt }) {
    const t = useTranslations('practice');
    const message = useErrorMessage();
    const start = useStart();
    return (
        <Screen>
            <Empty
                face="sad"
                title={t('attempt.abandonedTitle')}
                text={t('attempt.abandonedText')}
            >
                <FormError>{start.error ? message(start.error) : ''}</FormError>
                <View style={styles.buttons}>
                    <Button
                        busy={start.isPending}
                        onPress={() => start.mutate(again(attempt))}
                    >
                        {t('attempt.again')}
                    </Button>
                    <Button
                        variant="plain"
                        onPress={() => router.dismissTo('/tests')}
                    >
                        {t('start.others')}
                    </Button>
                </View>
            </Empty>
        </Screen>
    );
}

const styles = StyleSheet.create({
    buttons: { alignSelf: 'stretch', gap: space(3) },
});
