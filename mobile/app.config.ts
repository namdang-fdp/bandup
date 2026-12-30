import type { ExpoConfig } from 'expo/config';

const server =
    process.env.EXPO_PUBLIC_SERVER_URL || 'https://bandup.dorriss.com';
const { protocol, hostname } = new URL(server);
const local = ['localhost', '127.0.0.1', '10.0.2.2'].includes(hostname);
if (protocol !== 'https:' && !local)
    throw new Error('EXPO_PUBLIC_SERVER_URL must use https');

const config: ExpoConfig = {
    name: 'BandUp',
    slug: 'bandup',
    version: '0.1.0',
    scheme: 'bandup',
    orientation: 'portrait',
    userInterfaceStyle: 'light',
    platforms: ['android'],
    android: {
        package: 'com.dorriss.bandup',
        versionCode: 1,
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
        ['expo-secure-store', { configureAndroidBackup: false }],
        './plugins/no-backup',
        [
            'expo-build-properties',
            // Plain HTTP only for a server on the developer's own machine.
            { android: { usesCleartextTraffic: protocol === 'http:' } },
        ],
    ],
};

export default config;
