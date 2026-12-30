# BandUp for Android

Expo SDK 58 and React Native. The app is a second client of the API the site uses. Why it is built this way: [ADR-018](../docs/adr/018-android.md).

## Get the APK

Open the latest CI run of the pull request, download the artifact `bandup-apk` and install `app-release.apk` on the phone. Android asks to allow installs from this source. The artifact is kept for 7 days. It is signed with a debug key, so it cannot go to Google Play.

## Work on it

Needs Bun, JDK 17 and the Android SDK.

```bash
bun install
```

```bash
EXPO_PUBLIC_SERVER_URL=http://localhost:4010 bunx expo run:android
```

`EXPO_PUBLIC_SERVER_URL` is the address of the server, by default `https://bandup.dorriss.com`. Do not develop against production. `bun run mock` starts the mock server of [e2e/](e2e/server.ts) on port 4010; run `adb reverse tcp:4010 tcp:4010` so that the phone reaches it.

| Command                               | What it does                                             |
| ------------------------------------- | -------------------------------------------------------- |
| `bun run lint`, `check-types`, `test` | The checks of CI                                         |
| `bun run api:types`                   | Writes the types again from `backend/openapi.json`       |
| `bun run theme`                       | Writes the colours again from `design/system/tokens.css` |
| `e2e/run.sh <folder>`                 | Uses the release APK on the connected emulator           |

## Where things are

| Folder            | What is in it                                                          |
| ----------------- | ---------------------------------------------------------------------- |
| `src/app/`        | Screens. The path of the file is the address                           |
| `src/features/`   | API calls, hooks and parts of one area                                 |
| `src/lib/api/`    | Cookies, CSRF and errors. Every request goes through `client.ts`       |
| `src/components/` | Buttons, text, states. Icons are added one by one in `icons.ts`        |
| `messages/`       | Words that only the app has. The others come from `frontend/messages/` |

From `frontend/` the app may import only its messages and the files in [shared-files.js](shared-files.js). Lint refuses the rest.
