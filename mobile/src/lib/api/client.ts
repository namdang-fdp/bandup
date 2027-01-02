import Constants from 'expo-constants';
import { fetch } from 'expo/fetch';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { serverUrl } from '~/lib/config';
import { localeStore } from '~/lib/i18n/locale';
import { followServer } from '~/lib/server-clock';
import { createStore } from '~/lib/store';
import { createJar } from './cookies';
import { createHttp } from './http';

const key = 'cookies';
export const jar = createJar({
    read: () => SecureStore.getItemAsync(key),
    write: (text) => SecureStore.setItemAsync(key, text),
    remove: () => SecureStore.deleteItemAsync(key),
});

/** Undefined until the saved cookies are read. */
export const signedIn = createStore<boolean | undefined>(undefined);
export const syncSignedIn = () => signedIn.set(jar.hasSession());
void jar.load().then(syncSignedIn);

const { Release, Model } = Platform.constants as {
    Release: string;
    Model: string;
};

export const http = createHttp({
    origin: serverUrl,
    jar,
    fetch,
    // Shown in the list of signed-in devices. A header holds ASCII only.
    userAgent:
        `BandUp/${Constants.expoConfig?.version} (Android ${Release}; ${Model})`.replace(
            /[^\x20-\x7e]/g,
            '',
        ),
    locale: localeStore.get,
    onSessionEnd: syncSignedIn,
    onDate: followServer,
});
