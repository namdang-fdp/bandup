// Node has more than Hermes 260318099 of React Native 0.88. Without these the tests run what the phone runs.
Reflect.deleteProperty(Array.prototype, 'toSorted');
for (const name of [
    'PluralRules',
    'RelativeTimeFormat',
    'ListFormat',
    'Segmenter',
    'DisplayNames',
])
    Reflect.deleteProperty(Intl, name);
Reflect.deleteProperty(globalThis, 'structuredClone');
await import('../src/lib/engine');
export {};
