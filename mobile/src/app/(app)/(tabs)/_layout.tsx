import { Tabs } from 'expo-router';
import { StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';
import {
    ClipboardList,
    Headphones,
    House,
    Layers,
    User,
} from '~/components/icons';
import { colors, type } from '~/theme';

const tabs = [
    { name: 'index', title: 'today', Icon: House },
    { name: 'decks', title: 'decks', Icon: Layers },
    { name: 'listening', title: 'listening', Icon: Headphones },
    { name: 'tests', title: 'tests', Icon: ClipboardList },
    { name: 'me', title: 'me', Icon: User },
] as const;

/** Larger, the longest label is cut when five tabs share a phone of 360dp. */
const maxScale = 1.1;

export default function TabsLayout() {
    const t = useTranslations('app.tabs');
    const { bottom } = useSafeAreaInsets();
    return (
        <Tabs
            screenOptions={{
                headerShown: false,
                tabBarActiveTintColor: colors.brandText,
                tabBarInactiveTintColor: colors.mutedForeground,
                tabBarItemStyle: styles.tab,
                tabBarLabel: ({ color, children }) => (
                    <Text
                        numberOfLines={1}
                        maxFontSizeMultiplier={maxScale}
                        style={[styles.label, { color }]}
                    >
                        {children}
                    </Text>
                ),
                tabBarStyle: {
                    height: 58 + bottom,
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

const styles = StyleSheet.create({
    tab: { paddingHorizontal: 0 },
    label: { ...type.caption, fontSize: 12, textAlign: 'center' },
});
