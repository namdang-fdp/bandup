/** Hermes may lack Intl.PluralRules, which the messages need. These are the rules of our two languages. */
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

export {};
