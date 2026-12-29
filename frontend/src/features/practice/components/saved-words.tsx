import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { SaveCards } from '@/components/save-cards';
import { Input } from '@/components/ui/input';
import type { Word } from '../utils/reader';

/** Words that were kept while reading. With a meaning they can go into a deck. */
export function SavedWords({
    words,
    title,
}: {
    words: Word[];
    /** Of the test, for the name of a new deck. */
    title: string;
}) {
    const t = useTranslations('practice.reader');
    const id = useId();
    const [meanings, setMeanings] = useState<Record<number, string>>({});
    if (!words.length) return null;
    const items = words
        .map(({ text, sentence, start }) => ({
            term: text,
            meaningVi: (meanings[start] ?? '').trim(),
            sourceSentence: sentence,
        }))
        .filter(({ meaningVi }) => meaningVi);
    return (
        <section
            aria-labelledby={id}
            className="bg-card grid gap-3 rounded-3xl border px-4 py-4 shadow-xs md:px-5"
        >
            <h3 id={id} className="font-heading text-lg font-extrabold">
                {t('words')}
            </h3>
            <ul className="grid gap-3">
                {words.map(({ text, sentence, start }) => (
                    <li
                        key={start}
                        className="grid items-center gap-x-4 gap-y-2 sm:grid-cols-2"
                    >
                        <div className="min-w-0 break-words">
                            <p className="font-extrabold">{text}</p>
                            <p className="text-muted-foreground line-clamp-2 text-sm">
                                {sentence}
                            </p>
                        </div>
                        <Input
                            aria-label={t('meaningOf', { word: text })}
                            placeholder={t('meaning')}
                            maxLength={1000}
                            value={meanings[start] ?? ''}
                            onChange={({ target: { value } }) =>
                                setMeanings((all) => ({
                                    ...all,
                                    [start]: value,
                                }))
                            }
                        />
                    </li>
                ))}
            </ul>
            {items.length > 0 && (
                <div className="justify-self-end">
                    <SaveCards
                        // Another choice of words has not been saved yet.
                        key={items.map(({ term }) => term).join()}
                        items={items}
                        newTitle={t('deckTitle', { title }).slice(0, 200)}
                    >
                        {t('saveWords', { count: items.length })}
                    </SaveCards>
                </div>
            )}
        </section>
    );
}
