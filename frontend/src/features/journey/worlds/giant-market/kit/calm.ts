/** Whoever asked their device for less motion gets less. */
export const isCalm = () =>
    typeof matchMedia === 'function' &&
    matchMedia('(prefers-reduced-motion: reduce)').matches;
