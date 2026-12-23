/** The daily steps, in page order. Set `ready` when a feature ships and its "coming soon" label goes away. */
export const features = [
    { key: 'vocabulary', ready: false },
    { key: 'reading', ready: false },
    { key: 'writing', ready: false },
    { key: 'speaking', ready: false },
    { key: 'mock', ready: false },
] as const;

export type FeatureKey = (typeof features)[number]['key'];
