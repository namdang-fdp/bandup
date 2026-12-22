import { Baloo_2, Nunito } from 'next/font/google';
const body = Nunito({
    subsets: ['latin', 'vietnamese'],
    variable: '--identity-body',
});
const heading = Baloo_2({
    subsets: ['latin', 'vietnamese'],
    variable: '--identity-heading',
});
export const fontVariables = body.variable + ' ' + heading.variable;
