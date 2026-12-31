import { useTranslations } from 'next-intl';
import { Fragment, type ReactNode } from 'react';
import { Logo } from '@/components/logo';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { site } from '@/config/site';

type Section = {
    title: string;
    /** A fixed anchor that others link to. */
    id?: string;
    text?: string[];
    table?: { head: string[]; rows: string[][] };
    list?: string[];
    steps?: string[];
    after?: string[];
};

/** `{email}` becomes the contact link, so the address is written once; a web address links to itself. */
function withLinks(text: string) {
    return text.split(/(\{email\}|https:\/\/[^\s),]+)/).map((part, i) => {
        if (i % 2 === 0) return <Fragment key={i}>{part}</Fragment>;
        const email = part === '{email}';
        return (
            <a
                key={i}
                href={email ? `mailto:${site.email}` : part}
                className="text-brand-text font-bold wrap-anywhere underline"
            >
                {email ? site.email : part}
            </a>
        );
    });
}

const paragraphs = (texts?: string[]) =>
    texts?.map((text) => <p key={text}>{withLinks(text)}</p>);

/** A long legal text: the whole of it comes from the messages of its name. */
export function PolicyPage({
    language,
    name = 'privacy',
}: {
    language: ReactNode;
    name?: 'privacy' | 'purchasePolicy';
}) {
    const t = useTranslations(name);
    const sections = t.raw('sections') as Section[];
    return (
        <div className="mx-auto grid max-w-3xl gap-10 px-5 pt-4 pb-20">
            <header className="flex items-center justify-between">
                <Logo />
                {language}
            </header>
            <main className="grid gap-10 text-base leading-relaxed">
                <div className="grid gap-4">
                    <h1 className="text-4xl">{t('title')}</h1>
                    <p className="text-muted-foreground">{t('updated')}</p>
                    {name === 'privacy' && (
                        <p className="bg-brand-soft rounded-2xl p-5">
                            <strong>{t('summaryLabel' as 'title')}</strong>{' '}
                            {t('summary' as 'title')}
                        </p>
                    )}
                </div>
                {sections.map(
                    ({ title, id, text, table, list, steps, after }) => (
                        <section key={title} id={id} className="grid gap-4">
                            <h2 className="text-2xl">{title}</h2>
                            {paragraphs(text)}
                            {table && (
                                <Table className="table-fixed text-base">
                                    <TableHeader>
                                        <TableRow>
                                            {table.head.map((cell) => (
                                                <TableHead
                                                    key={cell}
                                                    className="whitespace-normal"
                                                >
                                                    {cell}
                                                </TableHead>
                                            ))}
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {table.rows.map((row) => (
                                            <TableRow key={row[0]}>
                                                {row.map((cell) => (
                                                    <TableCell
                                                        key={cell}
                                                        className="align-top wrap-break-word whitespace-normal"
                                                    >
                                                        {withLinks(cell)}
                                                    </TableCell>
                                                ))}
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            )}
                            {list && (
                                <ul className="grid list-disc gap-2 pl-5">
                                    {list.map((item) => (
                                        <li key={item}>{withLinks(item)}</li>
                                    ))}
                                </ul>
                            )}
                            {steps && (
                                <ol className="grid list-decimal gap-2 pl-5">
                                    {steps.map((step) => (
                                        <li key={step}>{withLinks(step)}</li>
                                    ))}
                                </ol>
                            )}
                            {paragraphs(after)}
                        </section>
                    ),
                )}
            </main>
        </div>
    );
}
