import { useQuery } from '@tanstack/react-query';
import { ChevronRight, EyeOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { ListState } from '@/components/list-state';
import { Card } from '@/components/ui/card';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { getTestSource } from '../api/ai-imports';
import { testsKey } from '../hooks/use-tests';
import { SourceText } from './source-view';

/** For reviewers: every word AI got to read, also those nobody sees in the file. */
export function SubmittedSource({ testId }: { testId: string }) {
    const t = useTranslations('content.origin');
    const query = useQuery({
        queryKey: [testsKey, 'admin', testId, 'source'],
        queryFn: () => getTestSource('admin', testId),
    });
    // Written by hand, or published and the text is deleted.
    if (!query.isError && !query.data?.files.length) return null;
    return (
        <Card className="gap-3 px-5 py-4">
            <ListState query={query} rows={1}>
                {({ files }) => {
                    const hidden = files.some(({ pages }) =>
                        pages.some((page) => page.hidden.length),
                    );
                    return (
                        <Collapsible className="grid min-w-0 gap-3">
                            <CollapsibleTrigger className="group focus-visible:ring-ring/50 flex items-center gap-1.5 justify-self-start rounded-lg text-left text-lg font-extrabold outline-none focus-visible:ring-[3px]">
                                <ChevronRight
                                    aria-hidden
                                    className="size-4 shrink-0 transition-transform group-data-[state=open]:rotate-90"
                                />
                                {t('review')}
                            </CollapsibleTrigger>
                            {hidden && (
                                <p className="bg-warning-soft flex items-center gap-2 rounded-2xl px-4 py-3 font-semibold">
                                    <EyeOff
                                        aria-hidden
                                        className="size-4 shrink-0"
                                    />
                                    {t('reviewHidden')}
                                </p>
                            )}
                            <CollapsibleContent className="grid max-h-[60dvh] gap-6 overflow-y-auto">
                                {files.map((file, i) => (
                                    <section
                                        key={i}
                                        className="grid min-w-0 gap-2"
                                    >
                                        <h3 className="font-extrabold break-words">
                                            {file.name ||
                                                t(
                                                    file.role === 'TEST'
                                                        ? 'pasted'
                                                        : 'pastedAnswers',
                                                )}
                                        </h3>
                                        <SourceText file={file} />
                                    </section>
                                ))}
                            </CollapsibleContent>
                        </Collapsible>
                    );
                }}
            </ListState>
        </Card>
    );
}
