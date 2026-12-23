'use client';

import { ErrorScreen } from '@/components/error-screen';

/** Keeps the sidebar, so the other pages stay one click away. */
export default function ErrorPage({ retry }: { retry: () => void }) {
    return <ErrorScreen retry={retry} embedded />;
}
