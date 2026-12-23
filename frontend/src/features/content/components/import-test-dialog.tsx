'use client';

import { FileJson, FileUp } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { skeleton } from '@/lib/exam/exam-structure';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { cn } from '@/lib/utils';
import { importTest } from '../api/tests';
import { useTestAction } from '../hooks/use-tests';
import { useToast } from '../hooks/use-toast';
import {
    importSchema,
    toImportIssues,
    type ImportIssue,
} from '../schemas/test';

const maxSize = 5 * 2 ** 20;
const shownIssues = 5;

export function ImportTestDialog() {
    const t = useTranslations('content');
    const message = useErrorMessage();
    const router = useRouter();
    const toast = useToast();
    const send = useTestAction(importTest);
    const [refusal, refuse] = useState<'json' | 'size' | ImportIssue[]>();
    const [over, setOver] = useState(false);

    async function read(file: File | undefined) {
        if (!file || send.isPending) return;
        send.reset();
        refuse(undefined);
        if (file.size > maxSize) return refuse('size');
        let content: unknown;
        try {
            content = JSON.parse(await file.text());
        } catch {
            return refuse('json');
        }
        const test = importSchema.safeParse(content);
        if (!test.success) return refuse(toImportIssues(test.error, content));
        send.mutate(test.data, {
            onSuccess: ({ created, test: { id } }) => {
                toast.success(created ? 'imported' : 'importedBefore');
                router.push(`/my/tests/${id}`);
            },
        });
    }

    function downloadSample() {
        const sample = skeleton({
            examCode: 'VSTEP',
            kind: 'PART',
            partCode: 'READING_PASSAGE_1',
            title: t('import.sampleTitle'),
            sourceType: 'COMMUNITY',
        });
        const url = URL.createObjectURL(
            new Blob([JSON.stringify(sample, null, 2)], {
                type: 'application/json',
            }),
        );
        const link = document.createElement('a');
        link.href = url;
        link.download = 'bandup-de-mau.json';
        link.click();
        URL.revokeObjectURL(url);
    }

    return (
        <Dialog
            onOpenChange={(open) => {
                if (open) return;
                refuse(undefined);
                send.reset();
            }}
        >
            <DialogTrigger asChild>
                <Button variant="outline">
                    <FileUp />
                    {t('import.open')}
                </Button>
            </DialogTrigger>
            <DialogContent closeLabel={t('close')}>
                <DialogHeader>
                    <DialogTitle>{t('import.title')}</DialogTitle>
                    <DialogDescription>{t('import.text')}</DialogDescription>
                </DialogHeader>
                <Label
                    aria-busy={send.isPending}
                    onDragOver={(event) => {
                        event.preventDefault();
                        setOver(true);
                    }}
                    onDragLeave={() => setOver(false)}
                    onDrop={(event) => {
                        event.preventDefault();
                        setOver(false);
                        void read(event.dataTransfer.files[0]);
                    }}
                    className={cn(
                        'focus-within:border-ring focus-within:ring-ring/50 hover:border-ring hover:bg-accent border-input bg-card grid cursor-pointer justify-items-center gap-2 rounded-2xl border-2 border-dashed px-4 py-8 text-center transition-colors focus-within:ring-[3px]',
                        over && 'border-primary bg-accent',
                    )}
                >
                    <FileJson aria-hidden className="text-brand-text size-8" />
                    <span className="font-extrabold">
                        {send.isPending ? t('import.busy') : t('import.choose')}
                    </span>
                    <span className="text-muted-foreground text-sm font-semibold">
                        {t('import.limit')}
                    </span>
                    <Input
                        type="file"
                        accept=".json,application/json"
                        className="sr-only"
                        onChange={({ target }) => {
                            void read(target.files?.[0]);
                            // Or choosing the same file again, now corrected, would do nothing.
                            target.value = '';
                        }}
                    />
                </Label>
                <FormError>
                    {send.error ? (
                        message(send.error)
                    ) : refusal === 'json' || refusal === 'size' ? (
                        t(`import.${refusal}`)
                    ) : refusal ? (
                        <>
                            {t('import.invalid')}
                            <ul className="grid gap-1">
                                {refusal
                                    .slice(0, shownIssues)
                                    .map(({ path, reason }, i) => (
                                        <li
                                            key={i}
                                            className="[overflow-wrap:anywhere]"
                                        >
                                            {path && <code>{path}</code>}
                                            {path && ': '}
                                            {t(`import.reason.${reason}`)}
                                        </li>
                                    ))}
                            </ul>
                            {refusal.length > shownIssues &&
                                t('import.more', {
                                    count: refusal.length - shownIssues,
                                })}
                        </>
                    ) : null}
                </FormError>
                <Button
                    variant="link"
                    className="justify-self-start px-0"
                    onClick={downloadSample}
                >
                    {t('import.sample')}
                </Button>
            </DialogContent>
        </Dialog>
    );
}
