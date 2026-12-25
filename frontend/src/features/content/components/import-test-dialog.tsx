'use client';

import { FileJson, FileUp } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { chip, useExamText } from '@/components/exam/exam-labels';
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
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { partsOf, skeleton } from '@/lib/exam/exam-structure';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { cn } from '@/lib/utils';
import { importTest, type SaveTest } from '../api/tests';
import { useTestAction } from '../hooks/use-tests';
import { useToast } from '../hooks/use-toast';
import type { ImportIssue } from '../schemas/test';
import { aiPrompt, type PromptChoice } from '../utils/ai-prompt';
import { toTest } from '../utils/read-answer';
import { withBlankParts } from '../utils/test-form';
import { Issues, maxSize, PasteAnswer } from './paste-answer';

export function ImportTestDialog() {
    const t = useTranslations('content');
    const message = useErrorMessage();
    const router = useRouter();
    const toast = useToast();
    const send = useTestAction(importTest);

    const create = (test: SaveTest) =>
        send.mutate(test, {
            onSuccess: ({ created, test: { id } }) => {
                toast.success(created ? 'imported' : 'importedBefore');
                router.push(`/my/tests/${id}`);
            },
        });
    const importing = {
        busy: send.isPending,
        error: send.error && message(send.error),
        reset: send.reset,
        create,
    };
    return (
        <Dialog onOpenChange={(open) => !open && send.reset()}>
            <DialogTrigger asChild>
                <Button variant="outline">
                    <FileUp />
                    {t('import.open')}
                </Button>
            </DialogTrigger>
            <DialogContent closeLabel={t('close')} className="sm:max-w-xl">
                <DialogHeader>
                    <DialogTitle>{t('import.title')}</DialogTitle>
                    <DialogDescription>{t('import.text')}</DialogDescription>
                </DialogHeader>
                <Tabs
                    defaultValue="ai"
                    onValueChange={send.reset}
                    className="min-w-0 gap-5"
                >
                    <TabsList aria-label={t('import.ways')}>
                        <TabsTrigger value="ai">{t('import.ai')}</TabsTrigger>
                        <TabsTrigger value="file">
                            {t('import.file')}
                        </TabsTrigger>
                    </TabsList>
                    <TabsContent value="ai" className="min-w-0">
                        <FromAi {...importing} />
                    </TabsContent>
                    <TabsContent value="file" className="grid min-w-0 gap-4">
                        <FromFile {...importing} />
                    </TabsContent>
                </Tabs>
            </DialogContent>
        </Dialog>
    );
}

type Importing = {
    busy: boolean;
    error: string | null;
    reset: () => void;
    create: (test: SaveTest) => void;
};

/** One part at a time: free AI tools cut long answers. The editor takes the other parts. */
function FromAi({ busy, error, reset, create }: Importing) {
    const t = useTranslations('content');
    const text = useExamText();
    const id = useId();
    const [choice, choose] = useState<PromptChoice>({
        examCode: 'VSTEP',
        kind: 'PART',
        partCode: 'READING_PASSAGE_1',
    });
    const parts = partsOf(choice.examCode).map(({ code }) => code);
    // A part of the other exam may still be chosen.
    const partCode = parts.includes(choice.partCode)
        ? choice.partCode
        : 'READING_PASSAGE_1';
    return (
        <div className="grid min-w-0 gap-5">
            <Choices
                label={t('paste.exam')}
                value={choice.examCode}
                options={{ VSTEP: 'VSTEP', IELTS: 'IELTS' }}
                onChange={(examCode) => choose({ ...choice, examCode })}
            />
            <Choices
                label={t('paste.kind')}
                value={choice.kind}
                options={{
                    PART: t('new.parts.PART.title'),
                    SKILL: t('new.parts.SKILL.title'),
                    FULL: t('new.parts.FULL.title'),
                }}
                onChange={(kind) => choose({ ...choice, kind })}
            />
            <div className="grid gap-2">
                <Label id={id}>
                    {t(choice.kind === 'PART' ? 'new.part' : 'paste.first')}
                </Label>
                <Select
                    value={partCode}
                    onValueChange={(next) =>
                        choose({ ...choice, partCode: next })
                    }
                >
                    <SelectTrigger
                        aria-labelledby={id}
                        className="w-full sm:w-80"
                    >
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {parts.map((code) => (
                            <SelectItem key={code} value={code}>
                                {text.part(code)}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                {choice.kind !== 'PART' && (
                    <p className="text-muted-foreground text-sm font-semibold">
                        {t('paste.others')}
                    </p>
                )}
            </div>
            <PasteAnswer
                prompt={aiPrompt({ ...choice, partCode })}
                action={t('paste.create')}
                busyLabel={t('import.busy')}
                busy={busy}
                error={error}
                onChange={reset}
                onAnswer={(test) => create(withBlankParts(test))}
            />
        </div>
    );
}

function Choices<Code extends string>({
    label,
    value,
    options,
    onChange,
}: {
    label: string;
    value: Code;
    options: Record<Code, string>;
    onChange: (code: Code) => void;
}) {
    const id = useId();
    return (
        <div className="grid gap-2">
            <Label id={id}>{label}</Label>
            <ToggleGroup
                type="single"
                aria-labelledby={id}
                value={value}
                onValueChange={(next) => next && onChange(next as Code)}
                className="flex-wrap gap-2"
            >
                {(Object.keys(options) as Code[]).map((code) => (
                    <ToggleGroupItem key={code} value={code} className={chip}>
                        {options[code]}
                    </ToggleGroupItem>
                ))}
            </ToggleGroup>
        </div>
    );
}

function FromFile({ busy, error, reset, create }: Importing) {
    const t = useTranslations('content.import');
    const [refusal, refuse] = useState<'json' | 'size' | ImportIssue[]>();
    const [over, setOver] = useState(false);

    async function read(file: File | undefined) {
        if (!file || busy) return;
        reset();
        refuse(undefined);
        if (file.size > maxSize) return refuse('size');
        let content: unknown;
        try {
            content = JSON.parse(await file.text());
        } catch {
            return refuse('json');
        }
        const result = toTest(content);
        if ('test' in result) create(result.test);
        else refuse(result.refusal as ImportIssue[]);
    }

    function downloadSample() {
        const sample = skeleton({
            examCode: 'VSTEP',
            kind: 'PART',
            partCode: 'READING_PASSAGE_1',
            title: t('sampleTitle'),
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
        <>
            <Label
                aria-busy={busy}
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
                    {busy ? t('busy') : t('choose')}
                </span>
                <span className="text-muted-foreground text-sm font-semibold">
                    {t('limit')}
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
                {error ??
                    (typeof refusal === 'string'
                        ? t(refusal)
                        : refusal && (
                              <Issues lead={t('invalid')} issues={refusal} />
                          ))}
            </FormError>
            <Button
                variant="link"
                className="justify-self-start px-0"
                onClick={downloadSample}
            >
                {t('sample')}
            </Button>
        </>
    );
}
