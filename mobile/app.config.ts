import type { ExpoConfig } from 'expo/config';

const server =
    process.env.EXPO_PUBLIC_SERVER_URL || 'https://bandup.dorriss.com';
const { protocol, hostname } = new URL(server);
const local = ['localhost', '127.0.0.1', '10.0.2.2'].includes(hostname);
if (protocol !== 'https:' && !local)
    throw new Error('EXPO_PUBLIC_SERVER_URL must use https');

const font = (family: string, weight: string) =>
    `./node_modules/@expo-google-fonts/${family}/${weight}/${family === 'nunito' ? 'Nunito' : 'Baloo2'}_${weight}.ttf`;
const fonts = [
    font('nunito', '500Medium'),
    font('nunito', '600SemiBold'),
    font('nunito', '700Bold'),
    font('nunito', '800ExtraBold'),
    font('baloo-2', '700Bold'),
    font('baloo-2', '800ExtraBold'),
];

const config: ExpoConfig = {
    name: 'BandUp',
    slug: 'bandup',
    version: '0.1.0',
    scheme: 'bandup',
    orientation: 'portrait',
    userInterfaceStyle: 'light',
    platforms: ['android'],
    icon: './assets/icon.png',
    backgroundColor: '#fcf9f7',
    android: {
        package: 'com.dorriss.bandup',
        versionCode: 1,
        adaptiveIcon: {
            foregroundImage: './assets/icon-foreground.png',
            backgroundColor: '#ba4374',
        },
        allowBackup: false,
        softwareKeyboardLayoutMode: 'resize',
        // Declared by libraries, used by nothing here.
        blockedPermissions: [
            'android.permission.READ_EXTERNAL_STORAGE',
            'android.permission.WRITE_EXTERNAL_STORAGE',
            'android.permission.SYSTEM_ALERT_WINDOW',
        ],
    },
    plugins: [
        'expo-router',
        [
            'expo-splash-screen',
            {
                image: './assets/splash.png',
                imageWidth: 200,
                backgroundColor: '#fcf9f7',
            },
        ],
        ['expo-font', { fonts }],
        ['expo-secure-store', { configureAndroidBackup: false }],
        './plugins/no-backup',
        // Nothing plays or records while another app is open.
        ['expo-audio', { enableBackgroundPlayback: false }],
        ['expo-video', { supportsBackgroundPlayback: false }],
        [
            'expo-build-properties',
            // Plain HTTP only for a server on the developer's own machine.
            { android: { usesCleartextTraffic: protocol === 'http:' } },
        ],
    ],
};

export default config;
