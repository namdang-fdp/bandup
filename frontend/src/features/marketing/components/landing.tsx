import Image from 'next/image';
import { site } from '@/config/site';

/** Placeholder until the designed landing page (design/screens/Main.dc.html) is built. */
export function Landing() {
    return (
        <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-6 text-center">
            <h1>
                <Image
                    src="/bandup-logo.svg"
                    alt={site.name}
                    width={240}
                    height={80}
                    priority
                    className="h-auto w-60"
                />
            </h1>
            <p className="text-muted-foreground">
                Phiên bản mới đang được xây dựng.
            </p>
        </main>
    );
}
