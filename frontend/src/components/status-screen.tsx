import Image from 'next/image';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Logo } from './logo';

/** Bu says what went wrong and offers a way out. Follows design/screens/NotFound.dc.html. */
export function StatusScreen({
    mood,
    code,
    title,
    text,
    embedded = false,
    children,
}: {
    mood: 'wow' | 'sad';
    code?: string;
    title: string;
    text: string;
    /** Inside a page that already has its own frame. */
    embedded?: boolean;
    children: ReactNode;
}) {
    // The page around it has the main landmark already.
    const Content = embedded ? 'div' : 'main';
    return (
        <div className={cn('flex flex-1 flex-col', !embedded && 'min-h-svh')}>
            {!embedded && (
                <header className="px-5 py-5 md:px-12">
                    <Logo />
                </header>
            )}
            <Content className="flex flex-1 flex-col items-center justify-center gap-4 px-5 pt-8 pb-20 text-center">
                <Image
                    src={`/bu-${mood}.svg`}
                    width={160}
                    height={160}
                    alt=""
                    priority
                    className="enter"
                />
                {code && (
                    <p className="enter text-brand-text font-heading text-5xl leading-none font-extrabold [--i:1]">
                        {code}
                    </p>
                )}
                <h1 className="enter text-3xl [--i:1] md:text-4xl">{title}</h1>
                <p className="enter text-muted-foreground max-w-md text-lg text-pretty [--i:2]">
                    {text}
                </p>
                <div className="enter mt-2 flex flex-wrap justify-center gap-3 [--i:3]">
                    {children}
                </div>
            </Content>
        </div>
    );
}
