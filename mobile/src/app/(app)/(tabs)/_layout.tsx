import { Tabs } from 'expo-router';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';
import { Headphones, House, Layers, User } from '~/components/icons';
import { colors, type } from '~/theme';

const tabs = [
    { name: 'index', title: 'today', Icon: House },
    { name: 'decks', title: 'decks', Icon: Layers },
    { name: 'listening', title: 'listening', Icon: Headphones },
    { name: 'me', title: 'me', Icon: User },
] as const;

export default function TabsLayout() {
    const t = useTranslations('app.tabs');
    const { fontScale } = useWindowDimensions();
    const { bottom } = useSafeAreaInsets();
    return (
        <Tabs
            screenOptions={{
                headerShown: false,
                tabBarActiveTintColor: colors.brandText,
                tabBarInactiveTintColor: colors.mutedForeground,
                tabBarLabelStyle: { ...type.caption, fontSize: 12 },
                tabBarStyle: {
                    // The labels grow with the text size of the phone.
                    height: 36 + 20 * Math.max(1, fontScale) + bottom,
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
