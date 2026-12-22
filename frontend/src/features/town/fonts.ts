import { Baloo_2 } from 'next/font/google';

const baloo = Baloo_2({ subsets: ['latin', 'vietnamese'] });

export const headingFont = baloo.className;
/** Next renames the font, and canvas text needs the real name. */
export const signFamily = baloo.style.fontFamily;
