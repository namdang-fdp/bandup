import { ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode, Ref } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useKeys } from '@/lib/hooks/use-keys';
import { cn } from '@/lib/utils';
import { maxLength } from '../schemas/deck';
import { plain } from '../utils/text';
import { Verdict } from './verdict';

/** A question that is answered by typing: the field, the verdict, and the buttons below. */
export function AnswerForm({
    prompt,
    label,
    field,
    typed,
    onType,
    right,
    near = false,
    notice,
    giveUp,
    onCheck,
    onGiveUp,
    onNext,
    children,
}: {
    /** What is asked. */
    prompt: ReactNode;
    label: string;
    field?: Ref<HTMLInputElement>;
    typed: string;
    onType: (typed: string) => void;
    /** Undefined before the answer. */
    right?: boolean;
    /** Right, but for a slip. */
    near?: boolean;
    /** Something to know before trying again. */
    notice?: string | false;
    giveUp: string;
    /** Only called with something to check, and once. */
    onCheck: () => void;
    onGiveUp: () => void;
    onNext: (right: boolean) => void;
    /** What the verdict says. */
    children: ReactNode;
}) {
    const t = useTranslations('vocabulary');
    const answered = right !== undefined;
    useKeys((key) => {
        if (key !== 'Enter' || right === undefined) return false;
        onNext(right);
        return true;
    });
    return (
        <form
            noValidate
            className="grid gap-5"
            onSubmit={(event) => {
                event.preventDefault();
                if (!answered && plain(typed)) onCheck();
            }}
        >
            <Card className="animate-in fade-in slide-in-from-right-3 gap-5 px-5 py-6 duration-200 motion-reduce:animate-none md:px-8 md:py-8">
                {prompt}
                <label className="grid gap-2">
                    <span className="text-muted-foreground text-sm font-semibold">
                        {label}
                    </span>
                    <Input
                        ref={field}
                        autoFocus
                        lang="en"
                        value={typed}
                        readOnly={answered}
                        maxLength={maxLength.term}
                        // Help from the keyboard would give the word away.
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        enterKeyHint="done"
                        aria-invalid={right === false}
                        className={cn(
                            'h-14 text-lg',
                            right && 'border-success bg-success-soft',
                            near && 'border-warning bg-warning-soft',
                        )}
                        onChange={({ target }) => onType(target.value)}
                    />
                </label>
                <p
                    role="status"
                    className="text-warning font-semibold empty:hidden"
                >
                    {notice}
                </p>
                <Verdict right={right} near={near}>
                    {children}
                </Verdict>
            </Card>
            {right !== undefined ? (
                <Button
                    // Another button than the ones before, so it takes the focus.
                    key="next"
                    type="button"
                    autoFocus
                    size="lg"
                    className="justify-self-end max-sm:w-full"
                    onClick={() => onNext(right)}
                >
                    {t('study.next')}
                    <ArrowRight />
                </Button>
            ) : (
                <div className="flex flex-wrap justify-end gap-3">
                    <Button
                        type="button"
                        variant="ghost"
                        size="lg"
                        className="max-sm:flex-1"
                        onClick={onGiveUp}
                    >
                        {giveUp}
                    </Button>
                    <Button
                        type="submit"
                        size="lg"
                        className="max-sm:flex-1"
                        disabled={!plain(typed)}
                    >
                        {t('type.check')}
                    </Button>
                </div>
            )}
        </form>
    );
}
