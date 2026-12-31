/** Where the app talks to. Set at build time; it is no secret. */
export const serverUrl = new URL(
    process.env.EXPO_PUBLIC_SERVER_URL || 'https://bandup.dorriss.com',
).origin;
