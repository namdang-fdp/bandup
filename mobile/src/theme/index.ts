import type { TextStyle } from 'react-native';
import { colors } from './colors';

export { colors, examColors } from './colors';
export type Color = keyof typeof colors;

/** design/system/tokens.css, in steps of 4. */
export const space = (steps: number) => steps * 4;
export const radius = { sm: 10, md: 14, lg: 24, xl: 32, full: 9999 };
/** Nothing to tap is smaller than this. */
export const touch = 48;

const text = (
    fontFamily: string,
    fontSize: number,
    lineHeight: number,
): TextStyle => ({ fontFamily, fontSize, lineHeight });

/** The type scale of the design system. Page titles use h2 here, h1 is for a big number or word. */
export const type = {
    h1: text('Baloo2_800ExtraBold', 36, 44),
    h2: text('Baloo2_700Bold', 26, 33),
    h3: text('Nunito_800ExtraBold', 19, 26),
    lead: text('Nunito_600SemiBold', 17, 26),
    body: text('Nunito_500Medium', 15, 22),
    strong: text('Nunito_700Bold', 15, 22),
    label: text('Nunito_800ExtraBold', 15, 20),
    caption: text('Nunito_600SemiBold', 13, 18),
} satisfies Record<string, TextStyle>;

export const shadow = {
    card: { boxShadow: '0 4px 14px -6px rgba(150, 50, 90, 0.14)' },
    raised: { boxShadow: '0 -8px 30px -12px rgba(150, 50, 90, 0.28)' },
};
