import { Button } from '@/components/ui/button';
import Link from 'next/link';

export function MissingDeck() {
    return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
            <p className="text-muted-foreground">
                This deck is not available on this device.
            </p>
            <Button asChild>
                <Link href="/flashcard">Back to flashcards</Link>
            </Button>
        </div>
    );
}
