import { StyleSheet, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';
import { Button } from '~/components/button';
import { LogOut } from '~/components/icons';
import { Load } from '~/components/load';
import { Screen } from '~/components/screen';
import { Text } from '~/components/text';
import {
    useChangeLocale,
    useProfile,
    useSignOut,
} from '~/features/identity/hooks';
import { LanguageSwitch } from '~/features/identity/language-switch';
import { space } from '~/theme';

export default function Me() {
    const t = useTranslations();
    const locale = useLocale();
    const profile = useProfile();
    const changeLocale = useChangeLocale();
    const signOut = useSignOut();
    return (
        <Screen edges={['top']}>
            <Load query={profile}>
                {({ displayName }) => <Text variant="h2">{displayName}</Text>}
            </Load>
            <View style={styles.row}>
                <Text variant="strong">{t('locale.label')}</Text>
                <LanguageSwitch
                    locale={locale}
                    onChange={(next) => changeLocale(next, locale)}
                />
            </View>
            <Button
                variant="plain"
                icon={LogOut}
                onPress={() => signOut.mutate()}
                busy={signOut.isPending}
                testID="sign-out"
            >
                {t('identity.signOut')}
            </Button>
        </Screen>
    );
}

const styles = StyleSheet.create({ row: { gap: space(2) } });
