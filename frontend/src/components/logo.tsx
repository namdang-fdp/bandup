import Image from 'next/image';
import Link from 'next/link';
import { site } from '@/config/site';

export function Logo({ className }: { className?: string }) {
    return (
        <Link href="/" className="rounded-xl">
            <Image
                src="/bandup-logo.svg"
                alt={site.name}
                width={136}
                height={42}
                priority
                className={className}
            />
        </Link>
    );
}
