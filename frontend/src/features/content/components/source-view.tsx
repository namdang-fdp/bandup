import { Download, EyeOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import type { TestSource } from '../api/ai-imports';

type SourceFile = TestSource['files'][number];

const viewable = ({ url, mimeType }: SourceFile) =>
    !!url && (mimeType === 'application/pdf' || mimeType.startsWith('image/'));

/** The files a test was read from: as they are, and the text AI got to read. */
export function SourceView({
    source,
    text = false,
    className,
}: {
    source: TestSource;
    /** Starts with the text: phones show no PDF inside a page. */
    text?: boolean;
    className?: string;
}) {
    const t = useTranslations('content.origin');
    const [chosen, choose] = useState(() =>
        String(
            Math.max(
                0,
                source.files.findIndex(({ role }) => role === 'TEST'),
            ),
        ),
    );
    const nameOf = ({ name, role }: SourceFile) =>
        name || t(role === 'TEST' ? 'pasted' : 'pastedAnswers');
    const file = source.files[Number(chosen)];
    return (
        <div className={cn('flex min-h-0 min-w-0 flex-col gap-3', className)}>
            {source.files.length > 1 ? (
                <Select value={chosen} onValueChange={choose}>
                    <SelectTrigger aria-label={t('file')} className="w-full">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {source.files.map((one, i) => (
                            <SelectItem key={i} value={String(i)}>
                                {nameOf(one)}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            ) : (
                <p className="font-bold break-words">{nameOf(file)}</p>
            )}
            {viewable(file) ? (
                <Tabs
                    key={chosen}
                    defaultValue={text ? 'text' : 'file'}
                    className="min-h-0 flex-1 gap-3"
                >
                    <TabsList aria-label={t('view')}>
                        <TabsTrigger value="file">{t('original')}</TabsTrigger>
                        <TabsTrigger value="text">{t('extracted')}</TabsTrigger>
                    </TabsList>
                    <TabsContent
                        value="file"
                        className="flex min-h-0 flex-col gap-2"
                    >
                        {file.mimeType === 'application/pdf' ? (
                            <iframe
                                src={file.url!}
                                title={nameOf(file)}
                                className="bg-muted min-h-0 w-full flex-1 rounded-2xl border"
                            />
                        ) : (
                            <div className="min-h-0 flex-1 overflow-auto rounded-2xl border">
                                {/* eslint-disable-next-line @next/next/no-img-element -- a signed link of storage */}
                                <img src={file.url!} alt={nameOf(file)} />
                            </div>
                        )}
                        <Original url={file.url!} />
                    </TabsContent>
                    <TabsContent
                        value="text"
                        className="min-h-0 overflow-y-auto"
                    >
                        <SourceText file={file} />
                    </TabsContent>
                </Tabs>
            ) : (
                <>
                    {file.url && <Original url={file.url} />}
                    {!file.url && file.name && (
                        <p className="text-muted-foreground text-sm font-semibold">
                            {t('gone')}
                        </p>
                    )}
                    <div className="min-h-0 flex-1 overflow-y-auto">
                        <SourceText file={file} />
                    </div>
                </>
            )}
        </div>
    );
}

function Original({ url }: { url: string }) {
    const t = useTranslations('content.origin');
    return (
        <Button variant="link" size="sm" className="self-start px-0" asChild>
            <a href={url} target="_blank" rel="noreferrer">
                <Download />
                {t('download')}
            </a>
        </Button>
    );
}

/** Text of strangers: only ever shown as plain text. */
export function SourceText({ file }: { file: SourceFile }) {
    const t = useTranslations('content.origin');
    return (
        <div
            // Without a control inside, the keyboard could not scroll it.
            tabIndex={0}
            role="region"
            aria-label={t('extracted')}
            className="focus-visible:ring-ring/50 grid gap-5 rounded-2xl outline-none focus-visible:ring-[3px] focus-visible:ring-inset"
        >
            {file.pages.map(({ number, text, hidden, scan }) => (
                <section key={number} className="grid min-w-0 gap-2">
                    {(file.pages.length > 1 || scan) && (
                        <h4 className="text-muted-foreground text-sm font-extrabold">
                            {t('page', { number })}
                            {scan && ` · ${t('scan')}`}
                        </h4>
                    )}
                    {hidden.length > 0 && (
                        <div className="bg-warning-soft grid gap-1 rounded-2xl px-4 py-3 text-sm">
                            <p className="flex items-center gap-2 font-extrabold">
                                <EyeOff aria-hidden className="size-4" />
                                {t('hidden')}
                            </p>
                            <p>{t(scan ? 'hiddenScan' : 'hiddenText')}</p>
                            <ul className="list-disc pl-5">
                                {hidden.map((piece, i) => (
                                    <li key={i} className="break-words">
                                        {piece}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                    {text ? (
                        <p
                            lang="en"
                            className="leading-relaxed break-words whitespace-pre-wrap"
                        >
                            {text}
                        </p>
                    ) : (
                        <p className="text-muted-foreground">{t('noText')}</p>
                    )}
                </section>
            ))}
        </div>
    );
}
