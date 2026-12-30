import { Tabs } from 'expo-router';
import { useTranslations } from 'use-intl';
import { House, Layers, User } from '~/components/icons';
import { colors, type } from '~/theme';

const tabs = [
    { name: 'index', title: 'today', Icon: House },
    { name: 'decks', title: 'decks', Icon: Layers },
    { name: 'me', title: 'me', Icon: User },
] as const;

export default function TabsLayout() {
    const t = useTranslations('app.tabs');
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
            {tabs.map(({ name, title, Icon }) => (
                <Tabs.Screen
                    key={name}
                    name={name}
                    options={{
                        title: t(title),
                        tabBarButtonTestID: `tab-${title}`,
                        tabBarIcon: ({ color }) => (
                            <Icon size={24} color={color} />
                        ),
                    }}
                />
            ))}
        </Tabs>
    );
}
