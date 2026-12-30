/** What the site can count on and Hermes, the engine of the app, does not have. */

// The messages need it. These are the rules of our two languages.
if (!('PluralRules' in Intl))
    Object.defineProperty(Intl, 'PluralRules', {
        value: class {
            constructor(private locale: string) {}
            select(count: number) {
                return this.locale.startsWith('en') && count === 1
                    ? 'one'
                    : 'other';
            }
        },
    });

// Hermes has its sisters toReversed, toSpliced and with, but not this one.
if (!('toSorted' in Array.prototype))
    // eslint-disable-next-line no-extend-native -- exactly what the standard says, and only where it is missing
    Object.defineProperty(Array.prototype, 'toSorted', {
        value<T>(this: T[], compare?: (a: T, b: T) => number) {
            return [...this].sort(compare);
        },
        configurable: true,
        writable: true,
    });

export {};
