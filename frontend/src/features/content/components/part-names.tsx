'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useExamText } from '@/components/exam/exam-labels';
import { AboutSelect } from '@/components/exam/test-about';
import { ListState } from '@/components/list-state';
import { Segments } from '@/components/segments';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { Workspace } from '@/components/workspace';
import type { TestPart, TestParts } from '@/features/practice/api/attempts';
import { partsKey, useParts } from '@/features/practice/hooks/use-attempts';
import type { ExamCode } from '@/lib/exam/exam-structure';
import { updatePart } from '../api/tests';
import { useToast } from '../hooks/use-toast';

const exams: ExamCode[] = ['IELTS', 'VSTEP'];

/** What learners see on each part of the published tests, edited in its row. */
export function PartNames() {
    const t = useTranslations('content.parts');
    const content = useTranslations('content');
    const [exam, pick] = useState<ExamCode>('IELTS');
    const tests = useParts(exam);
    return (
        <Workspace
            wide
            title={t('title')}
            back={{ href: '/admin/tests', text: content('review.title') }}
            actions={
                <Segments
                    label={content('list.exam')}
                    value={exam}
                    items={exams.map((code) => ({ value: code, text: code }))}
                    onChange={pick}
                />
            }
        >
            <ListState query={tests}>
                {(data) =>
                    data.length ? (
                        <Card className="px-4 py-2">
                            <Table className="min-w-[48rem]">
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>{t('test')}</TableHead>
                                        <TableHead>{t('part')}</TableHead>
                                        <TableHead>{t('name')}</TableHead>
                                        <TableHead>{t('topic')}</TableHead>
                                        <TableHead>
                                            <span className="sr-only">
                                                {t('save')}
                                            </span>
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {data.flatMap((test) =>
                                        test.parts.map((part) => (
                                            <Row
                                                key={part.sectionId}
                                                test={test}
                                                part={part}
                                            />
                                        )),
                                    )}
                                </TableBody>
                            </Table>
                        </Card>
                    ) : (
                        <Card className="items-center px-6 py-12 text-center">
                            <p className="text-lg font-bold">
                                {t('empty', { exam })}
                            </p>
                        </Card>
                    )
                }
            </ListState>
        </Workspace>
    );
}

function Row({ test, part }: { test: TestParts; part: TestPart }) {
    const t = useTranslations('content.parts');
    const toast = useToast();
    const queries = useQueryClient();
    const [title, setTitle] = useState(part.title ?? '');
    const [topic, setTopic] = useState(part.topic);
    const save = useMutation({
        mutationFn: updatePart,
        onSuccess: () => {
            toast.success('partSaved');
            return queries.invalidateQueries({ queryKey: partsKey });
        },
        onError: toast.error,
    });
    const name = useExamText().part(part.partCode);
    const of = { part: name, test: test.title };
    const changed = title.trim() !== (part.title ?? '') || topic !== part.topic;
    return (
        <TableRow>
            <TableCell className="font-bold whitespace-normal">
                {test.title}
            </TableCell>
            <TableCell>{name}</TableCell>
            <TableCell>
                <Input
                    value={title}
                    maxLength={200}
                    aria-label={t('nameOf', of)}
                    className="min-w-56"
                    onChange={({ target }) => setTitle(target.value)}
                />
            </TableCell>
            <TableCell>
                <AboutSelect
                    name="topic"
                    value={topic}
                    none={t('noTopic')}
                    aria-label={t('topicOf', of)}
                    className="w-44"
                    onChange={(next) => setTopic(next ?? null)}
                />
            </TableCell>
            <TableCell>
                <Button
                    size="sm"
                    aria-label={t('saveOf', of)}
                    disabled={!changed || save.isPending}
                    onClick={() =>
                        save.mutate({
                            testId: test.testId,
                            sectionId: part.sectionId,
                            title: title.trim() || null,
                            topic,
                        })
                    }
                >
                    {t('save')}
                </Button>
            </TableCell>
        </TableRow>
    );
}
