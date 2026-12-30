import { redirect } from 'next/navigation';

/** The library had a page of its own before it moved to the decks. */
export default function Page() {
    redirect('/decks');
}
