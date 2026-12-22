'use client';
import { usePathname } from 'next/navigation';
import { Header } from '@/components/header';
import { Footer } from '@/components/footer';
import { Toaster } from '@/components/ui/sonner';
import { useRefreshToken } from '@/lib/service/auth';
import { initDeckAutoClear } from '@/lib/utils-client';

// At load, not in an effect: a page effect would read the deck before it is cleared.
if (typeof window !== 'undefined') initDeckAutoClear();

function AutoRefeshToken() {
    useRefreshToken();
    return null;
}

export default function ClientLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const pathname = usePathname();
    const isFlashcardMemorizePage = /^\/flashcard\/[^/]+\/memorize/.test(
        pathname,
    );
    const hideLayout =
        pathname.includes('/do') ||
        pathname.includes('/writing-result') ||
        pathname.includes('/speaking-result') ||
        pathname.includes('/result') ||
        pathname.startsWith('/memorize') ||
        isFlashcardMemorizePage ||
        /^\/flashcard\/[^/]+\/test$/.test(pathname) ||
        pathname.startsWith('/admin') ||
        pathname.startsWith('/dictation/') ||
        pathname.startsWith('/room');

    return (
        <>
            <AutoRefeshToken />
            {!hideLayout && <Header />}
            {children}
            {!hideLayout && <Footer />}
            <Toaster />
        </>
    );
}
