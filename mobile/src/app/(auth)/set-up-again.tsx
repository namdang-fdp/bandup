import { useRouter } from 'expo-router';
import { Linking } from 'react-native';
import { useTranslations } from 'use-intl';
import { Button } from '~/components/button';
import { AuthScreen } from '~/features/identity/auth-screen';
import { serverUrl } from '~/lib/config';

/** After an administrator removed the old factor. Rare, so the site does it. */
export default function SetUpAgain() {
    const t = useTranslations();
    const router = useRouter();
    return (
        <AuthScreen
            greeting="twoFactor"
            title={t('identity.setUpAgain')}
            description={t('identity.setUpAgainText')}
        >
            <Button
                onPress={() => void Linking.openURL(`${serverUrl}/auth/login`)}
            >
                {t('app.setUpOnSite')}
            </Button>
            <Button variant="link" onPress={() => router.back()}>
                {t('identity.backToSignIn')}
            </Button>
        </AuthScreen>
    );
}
