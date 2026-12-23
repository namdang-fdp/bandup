import { LegacyCleanup } from '@/features/identity/components/legacy-cleanup';

export default function IdentityLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <>
            <LegacyCleanup />
            {children}
        </>
    );
}
