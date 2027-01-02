import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import {
    KeyboardAvoidingView,
    ScrollView,
    StyleSheet,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocale, useTranslations } from 'use-intl';
import { Bu } from '~/components/bu';
import { Text } from '~/components/text';
import { setLocale } from '~/lib/i18n/locale';
import { colors, radius, space } from '~/theme';
import { LanguageSwitch } from './language-switch';

/** Bu greets on pink, and the task is below. */
export function AuthScreen({
    greeting,
    title,
    description,
    children,
}: {
    greeting: 'login' | 'register' | 'verify' | 'twoFactor' | 'forgot';
    title: string;
    description?: ReactNode;
    children: ReactNode;
}) {
    const t = useTranslations('identity.greeting');
    const insets = useSafeAreaInsets();
    return (
        <KeyboardAvoidingView behavior="padding" style={styles.page}>
            <ScrollView
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{
                    paddingBottom: space(8) + insets.bottom,
                }}
            >
                <View
                    style={[styles.hero, { paddingTop: insets.top + space(3) }]}
                >
                    <View style={styles.bar}>
                        <Image
                            source={require('../../../assets/logo.png')}
                            accessibilityLabel="BandUp"
                            contentFit="contain"
                            style={styles.logo}
                        />
                        <LanguageSwitch
                            locale={useLocale()}
                            onChange={setLocale}
                        />
                    </View>
                    <View style={styles.greeting}>
                        <Bu size={104} />
                        <Text variant="h3" style={styles.words}>
                            {t(`${greeting}.title`)}
                        </Text>
                    </View>
                </View>
                <View style={styles.task}>
                    <View style={styles.head}>
                        <Text variant="h2">{title}</Text>
                        {!!description && (
                            <Text color="mutedForeground">{description}</Text>
                        )}
                    </View>
                    {children}
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    page: { flex: 1, backgroundColor: colors.background },
    hero: {
        paddingHorizontal: space(5),
        gap: space(2),
        backgroundColor: colors.brand,
        borderBottomLeftRadius: radius.xl,
        borderBottomRightRadius: radius.xl,
    },
    bar: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: space(2),
    },
    logo: { width: 112, height: 36 },
    greeting: { flexDirection: 'row', alignItems: 'center', gap: space(3) },
    words: { flex: 1 },
    task: { padding: space(5), gap: space(5) },
    head: { gap: space(1) },
});
