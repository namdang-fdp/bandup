import { focusManager, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Toaster } from '~/components/toast';
import { signedIn } from '~/lib/api/client';
import { queries } from '~/lib/api/queries';
import { I18n } from '~/lib/i18n';
import { useStore } from '~/lib/store';
import { colors } from '~/theme';

void SplashScreen.preventAutoHideAsync();
// Coming back to the app counts as looking at it again.
AppState.addEventListener('change', (state) =>
    focusManager.setFocused(state === 'active'),
);

export default function RootLayout() {
    const known = useStore(signedIn);
    useEffect(() => {
        if (known !== undefined) SplashScreen.hide();
    }, [known]);
    if (known === undefined) return null;
    return (
        <SafeAreaProvider>
            <QueryClientProvider client={queries}>
                <I18n>
                    <StatusBar style="dark" />
                    <Stack
                        screenOptions={{
                            headerShown: false,
                            contentStyle: {
                                backgroundColor: colors.background,
                            },
                        }}
                    >
                        <Stack.Protected guard={known} redirectTo="(auth)">
                            <Stack.Screen name="(tabs)" />
                        </Stack.Protected>
                        <Stack.Protected guard={!known} redirectTo="(tabs)">
                            <Stack.Screen name="(auth)" />
                        </Stack.Protected>
                    </Stack>
                    <Toaster />
                </I18n>
            </QueryClientProvider>
        </SafeAreaProvider>
    );
}
