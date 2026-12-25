'use client';

import { ErrorScreen } from '@/components/error-screen';

export default function ErrorPage({ retry }: { retry: () => void }) {
    return <ErrorScreen retry={retry} home="/" />;
}
