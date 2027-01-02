import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

/** The one thing to do next, large, above the shelves. */
export function SuggestionCard({
    heading,
    art,
    title,
    meta,
    note,
    action,
    another,
    anotherText,
}: {
    heading: string;
    /** Fills the picture half. */
    art: ReactNode;
    title: ReactNode;
    meta?: string;
    /** A fact about this learner, or what the thing itself says. */
    note?: string;
    action: ReactNode;
    /** Shows a different suggestion. */
    another?: () => void;
    anotherText?: string;
}) {
    return (
        <section className="grid gap-3">
            <h2 className="text-2xl">{heading}</h2>
            <Card className="gap-0 overflow-hidden p-0 md:grid md:grid-cols-[min(46%,32rem)_minmax(0,1fr)]">
                <div className="group relative aspect-video overflow-hidden md:aspect-auto md:min-h-72">
                    {art}
                </div>
                <div className="grid content-center gap-3 p-6">
                    <div>
                        <h3 className="text-2xl font-extrabold break-words">
                            {title}
                        </h3>
                        {meta && (
                            <p className="text-muted-foreground text-sm font-semibold">
                                {meta}
                            </p>
                        )}
                    </div>
                    {note && (
                        <p className="bg-accent rounded-2xl px-4 py-2 font-semibold">
                            {note}
                        </p>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                        {action}
                        {another && (
                            <Button variant="link" onClick={another}>
                                {anotherText}
                            </Button>
                        )}
                    </div>
                </div>
            </Card>
        </section>
    );
}
