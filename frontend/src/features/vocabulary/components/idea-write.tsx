'use client';

import { ArrowLeft } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { FormError } from '@/components/form-error';
import { ListState } from '@/components/list-state';
import { Segments } from '@/components/segments';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { MorphButton } from '@/components/ui/morph-button';
import { Textarea } from '@/components/ui/textarea';
import { useAccount } from '@/lib/auth/use-account';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import {
    submitIdea,
    type IdeaQuestion,
    type Ideas,
    type SubmitIdea,
} from '../api/ideas';
import { useDeckAction } from '../hooks/use-decks';
import { useIdeas } from '../hooks/use-ideas';
import { draftOf, levelOf, levels, nextQuestion } from '../utils/ideas';
import { blocked, IdeasOff } from './ideas-off';

const maxLength = 1500;

export function IdeaWrite({ id }: { id: string }) {
    const t = useTranslations('ideas');
    const errors = useTranslations('errors');
    const ideas = useIdeas();
    const question = ideas.data?.questions.find((item) => item.id === id);
    return (
        <main className="mx-auto grid w-full max-w-3xl content-start gap-6 px-4 py-6 md:py-10">
            <header className="flex items-center gap-2">
                <Button
                    variant="ghost"
                    size="icon"
                    className="text-brand-text -ml-2"
                    asChild
                >
                    <Link href="/ideas" aria-label={t('title')}>
                        <ArrowLeft className="size-5" />
                    </Link>
                </Button>
                <h1 className="text-2xl md:text-3xl">{t('writeTitle')}</h1>
            </header>
            {/* Reading the list again may fail, which must not take the text away. */}
            {ideas.data && question ? (
                <Form key={id} ideas={ideas.data} question={question} />
            ) : (
                <ListState query={ideas}>
                    {() => <FormError>{errors('NOT_FOUND')}</FormError>}
                </ListState>
            )}
        </main>
    );
}

function Form({ ideas, question }: { ideas: Ideas; question: IdeaQuestion }) {
    const t = useTranslations('ideas');
    const message = useErrorMessage();
    const router = useRouter();
    const field = useId();
    const { session, profile } = useAccount();
    const draft = draftOf(session.id, question.id);
    const [answer, setAnswer] = useState(draft.read);
    const [targetLevel, setLevel] = useState(() => levelOf(profile));
    const submit = useDeckAction(
        async (body: SubmitIdea) => {
            const { id } = await submitIdea(body);
            draft.write('');
            router.push(`/ideas/${id}`);
        },
        ['vocabulary', 'ideas'],
    );
    const next = nextQuestion(ideas.questions, question.id);
    const busy = submit.isPending || submit.isSuccess;
    const off = blocked(ideas) !== undefined || !/\p{L}/u.test(answer);
    return (
        <form
            className="grid gap-5"
            onSubmit={(event) => {
                event.preventDefault();
                if (off || busy) return;
                submit.mutate({ questionId: question.id, targetLevel, answer });
            }}
        >
            <Card className="gap-2 px-6">
                <p className="text-muted-foreground text-sm font-semibold">
                    {t(`topic.${question.topic}`)} ·{' '}
                    {t(`kind.${question.kind}`)}
                </p>
                <h2 lang="en" className="text-xl text-pretty md:text-2xl">
                    {question.promptEn}
                </h2>
                <p lang="vi" className="text-muted-foreground text-pretty">
                    {question.promptVi}
                </p>
            </Card>
            <div className="flex flex-wrap items-center gap-3">
                <span aria-hidden className="font-bold">
                    {t('level')}
                </span>
                <Segments
                    label={t('level')}
                    value={targetLevel}
                    items={levels.map((value) => ({ value, text: value }))}
                    onChange={setLevel}
                />
            </div>
            <div className="grid gap-2">
                <Label htmlFor={field}>{t('answer')}</Label>
                <Textarea
                    id={field}
                    value={answer}
                    maxLength={maxLength}
                    // Read-only and not disabled, so the keyboard stays where it is.
                    readOnly={busy}
                    // It would mark the Vietnamese, and show mistakes before submitting.
                    spellCheck={false}
                    aria-describedby={`${field}-hint`}
                    className="min-h-48"
                    onChange={({ target }) => {
                        setAnswer(target.value);
                        draft.write(target.value);
                    }}
                />
                <p
                    id={`${field}-hint`}
                    className="text-muted-foreground flex flex-wrap justify-between gap-x-4 text-sm"
                >
                    <span>{t('answerHint')}</span>
                    <span className="tabular-nums">
                        {t('length', {
                            words: answer.split(/\s+/).filter(Boolean).length,
                            length: answer.length,
                            max: maxLength,
                        })}
                    </span>
                </p>
            </div>
            {!busy && <IdeasOff ideas={ideas} />}
            <FormError>{submit.error && message(submit.error)}</FormError>
            <div className="flex flex-wrap items-center justify-between gap-3">
                {next ? (
                    <Button variant="ghost" asChild>
                        <Link href={`/ideas/questions/${next.id}`}>
                            {t('skip')}
                        </Link>
                    </Button>
                ) : (
                    <span />
                )}
                <MorphButton
                    type="submit"
                    size="lg"
                    disabled={off && !busy}
                    phase={busy ? 'busy' : 'idle'}
                    busyLabel={t('submitting')}
                >
                    {t('submit')}
                </MorphButton>
            </div>
        </form>
    );
}
