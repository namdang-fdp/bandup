import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslations } from 'use-intl';
import { Text } from '~/components/text';
import { locales, type Locale } from '~/lib/i18n/locale';
import { colors, radius, space, touch } from '~/theme';

/** Both languages in their own words. */
export function LanguageSwitch({
    locale,
    onChange,
}: {
    locale: Locale;
    onChange: (locale: Locale) => void;
}) {
    const t = useTranslations();
    return (
        <View
            accessibilityRole="radiogroup"
            accessibilityLabel={t('locale.label')}
            style={styles.group}
        >
            {locales.map((option) => {
                const chosen = option === locale;
                return (
                    <Pressable
                        key={option}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: chosen }}
                        onPress={() => !chosen && onChange(option)}
                        testID={`language-${option}`}
                        style={[styles.option, chosen && styles.chosen]}
                    >
                        <Text
                            variant="label"
                            color={chosen ? 'primaryForeground' : 'foreground'}
                        >
                            {t(`app.language.${option}`)}
                        </Text>
                    </Pressable>
                );
            })}
        </View>
    );
}

const styles = StyleSheet.create({
    group: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        padding: 3,
        borderRadius: radius.lg,
        backgroundColor: colors.card,
    },
    option: {
        minHeight: touch,
        justifyContent: 'center',
        paddingHorizontal: space(4),
        borderRadius: radius.full,
    },
    chosen: { backgroundColor: colors.primary },
});
