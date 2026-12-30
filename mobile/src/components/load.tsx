import type { UseQueryResult } from '@tanstack/react-query';
import { CloudOff, RefreshCw, WifiOff } from '~/components/icons';
import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';
import { ApiError } from '../../../frontend/src/lib/api/errors';
import { useErrorMessage } from '~/lib/api/use-error-message';
import { colors, space } from '~/theme';
import { Bu, type Face } from './bu';
import { Button } from './button';
import { Text } from './text';

export function Loading() {
    const t = useTranslations('status');
    return (
        <View
            style={styles.state}
            accessible
            accessibilityLabel={t('loading')}
            accessibilityRole="progressbar"
        >
            <ActivityIndicator size="large" color={colors.primary} />
        </View>
    );
}

/** What went wrong, and a way to try again. */
export function Failure({
    error,
    onRetry,
    busy,
}: {
    error: unknown;
    onRetry?: () => void;
    busy?: boolean;
}) {
    const t = useTranslations('status');
    const message = useErrorMessage();
    const offline = error instanceof ApiError && error.status === null;
    const Icon = offline ? WifiOff : CloudOff;
    return (
        <View style={styles.state} accessibilityRole="alert">
            <Icon size={40} color={colors.mutedForeground} />
            <Text variant="lead" color="mutedForeground" center>
                {message(error)}
            </Text>
            {onRetry && (
                <Button
                    variant="secondary"
                    icon={RefreshCw}
                    onPress={onRetry}
                    busy={busy}
                    testID="retry"
                >
                    {t('retry')}
                </Button>
            )}
        </View>
    );
}

/** Nothing here yet: Bu says so, and the way on. */
export function Empty({
    face = 'hello',
    title,
    text,
    children,
}: {
    face?: Face;
    title: string;
    text?: string;
    children?: ReactNode;
}) {
    return (
        <View style={styles.state}>
            <Bu face={face} />
            <Text variant="h3" center>
                {title}
            </Text>
            {!!text && (
                <Text color="mutedForeground" center>
                    {text}
                </Text>
            )}
            {children}
        </View>
    );
}

/** Loading, failed or there. A later check that fails keeps showing what there was. */
export function Load<T>({
    query,
    children,
}: {
    query: Pick<UseQueryResult<T>, 'data' | 'error' | 'isFetching'> & {
        refetch: () => unknown;
    };
    children: (data: T) => ReactNode;
}) {
    const { data, error, refetch, isFetching } = query;
    if (data !== undefined) return children(data);
    if (error)
        return (
            <Failure
                error={error}
                onRetry={() => void refetch()}
                busy={isFetching}
            />
        );
    return <Loading />;
}

const styles = StyleSheet.create({
    state: {
        flexGrow: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: space(4),
        padding: space(6),
    },
});
