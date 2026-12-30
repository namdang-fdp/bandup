import { useNavigation, usePreventRemove } from 'expo-router';
import { Alert } from 'react-native';
import { useTranslations } from 'use-intl';

/** Asks before what was typed gets lost. */
export function useLeaveGuard(unsaved: boolean) {
    const t = useTranslations('app.leave');
    const navigation = useNavigation();
    usePreventRemove(unsaved, ({ data }) =>
        Alert.alert(t('title'), t('text'), [
            { text: t('stay'), style: 'cancel' },
            {
                text: t('leave'),
                style: 'destructive',
                onPress: () => navigation.dispatch(data.action),
            },
        ]),
    );
}
