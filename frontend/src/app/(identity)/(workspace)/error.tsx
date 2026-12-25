'use client';

import { ErrorScreen } from '@/components/error-screen';

/** For the pages without the sidebar. Whoever is here is signed in. */
export default function ErrorPage({ retry }: { retry: () => void }) {
    return <ErrorScreen retry={retry} />;
}
