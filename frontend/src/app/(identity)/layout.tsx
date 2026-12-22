import { notFound } from 'next/navigation';
import { fontVariables } from '@/features/identity/fonts';
import { Preview } from '@/features/identity/components/preview';
import './identity.css';

export default function IdentityLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    // No identity route is public until BAND-18 and the server guards are in place.
    if (process.env.NODE_ENV !== 'development') notFound();
    return (
        <div className={fontVariables}>
            <Preview>{children}</Preview>
        </div>
    );
}
