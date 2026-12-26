/** Azure's names of the voices, in words for people. */
const voices = {
    'en-US-JennyNeural': { name: 'Jenny', accent: 'US' },
    'en-US-GuyNeural': { name: 'Guy', accent: 'US' },
    'en-GB-SoniaNeural': { name: 'Sonia', accent: 'GB' },
    'en-GB-RyanNeural': { name: 'Ryan', accent: 'GB' },
    'en-AU-NatashaNeural': { name: 'Natasha', accent: 'AU' },
    'en-AU-WilliamNeural': { name: 'William', accent: 'AU' },
} as const;
export type Accent = (typeof voices)[keyof typeof voices]['accent'];

export const voiceOf = (code: string) =>
    code in voices ? voices[code as keyof typeof voices] : null;
