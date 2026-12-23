import { Baloo_2, Nunito } from 'next/font/google';

const heading = Baloo_2({
    subsets: ['latin', 'vietnamese'],
    variable: '--landing-heading',
});
const body = Nunito({
    subsets: ['latin', 'vietnamese'],
    variable: '--landing-body',
});

export const fontVariables = `${heading.variable} ${body.variable}`;
