import { useSyncExternalStore } from 'react';

const subscribeTo = (query: string) => (onChange: () => void) => {
    const mql = window.matchMedia(query);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
};

const MOBILE_QUERY = '(max-width: 767px)';
const ROOMY_QUERY = '(min-width: 1280px)';
const subscribeMobile = subscribeTo(MOBILE_QUERY);
const subscribeRoomy = subscribeTo(ROOMY_QUERY);

export function useIsMobile() {
    return useSyncExternalStore(
        subscribeMobile,
        () => window.matchMedia(MOBILE_QUERY).matches,
        () => false,
    );
}

/** Room for two columns next to the sidebar. */
export function useIsRoomy() {
    return useSyncExternalStore(
        subscribeRoomy,
        () => window.matchMedia(ROOMY_QUERY).matches,
        () => false,
    );
}
