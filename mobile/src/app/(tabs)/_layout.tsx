import { Tabs } from 'expo-router';
import { useTranslations } from 'use-intl';
import { User } from '~/components/icons';
import { useLocaleSync, useProfile } from '~/features/identity/hooks';
import { colors, type } from '~/theme';

export default function TabsLayout() {
    const t = useTranslations('app.tabs');
    useLocaleSync(useProfile().data?.uiLocale);
    return (
        <Tabs
            screenOptions={{
                headerShown: false,
                tabBarActiveTintColor: colors.brandText,
                tabBarInactiveTintColor: colors.mutedForeground,
                tabBarLabelStyle: { ...type.caption, fontSize: 12 },
                tabBarStyle: {
                    backgroundColor: colors.card,
                    borderTopColor: colors.border,
                },
                sceneStyle: { backgroundColor: colors.background },
            }}
        >
            <Tabs.Screen
                name="index"
                options={{
                    title: t('me'),
                    tabBarIcon: ({ color }) => <User size={24} color={color} />,
                }}
            />
        </Tabs>
    );
}
