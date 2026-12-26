import { Check, Copy } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, type ReactNode } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { MorphButton } from '@/components/ui/morph-button';
import { Textarea } from '@/components/ui/textarea';
import type { Answer, ImportIssue, Refusal } from '@/lib/ai-answer';

export const maxSize = 5 * 2 ** 20;
const shownIssues = 5;

/** Copies the prompt for an AI of the author's choice and takes in what it answers. */
export function PasteAnswer<T>({
    text,
    prompt,
    read,
    action,
    busyLabel,
    busy = false,
    error,
    onChange,
    onAnswer,
}: {
    /** What to do with the prompt. */
    text: string;
    prompt: string;
    read: (answer: string) => Answer<T>;
    /** What the button does with the answer. */
    action: string;
    busyLabel?: string;
    busy?: boolean;
    /** What went wrong after the answer was read. */
    error?: ReactNode;
    onChange?: () => void;
    onAnswer: (value: T) => void;
}) {
    const t = useTranslations('content.paste');
    const id = useId();
    const [copied, setCopied] = useState<string>();
    const [blocked, setBlocked] = useState(false);
    const [answer, setAnswer] = useState('');
    const [refusal, refuse] = useState<Refusal | 'size'>();

    function copy() {
        // Without https the browser has no clipboard. Then the text is shown to select.
        if (!navigator.clipboard) return setBlocked(true);
        navigator.clipboard.writeText(prompt).then(
            () => {
                setBlocked(false);
                setCopied(prompt);
            },
            () => setBlocked(true),
        );
    }

    function take() {
        if (new Blob([answer]).size > maxSize) return refuse('size');
        const result = read(answer);
        if ('refusal' in result) return refuse(result.refusal);
        refuse(undefined);
        onAnswer(result.value);
    }

    return (
        <div className="grid min-w-0 gap-5">
            <div className="grid gap-2">
                <p className="text-sm">{text}</p>
                <Button
                    variant="secondary"
                    className="justify-self-start"
                    onClick={copy}
                >
                    {copied === prompt ? <Check /> : <Copy />}
                    <span aria-live="polite">
                        {t(copied === prompt ? 'copied' : 'copy')}
                    </span>
                </Button>
                {blocked && (
                    <>
                        <p role="alert" className="text-sm font-semibold">
                            {t('blocked')}
                        </p>
                        <Textarea
                            readOnly
                            aria-label={t('prompt')}
                            value={prompt}
                            className="max-h-40 resize-none font-mono text-sm font-normal"
                            onFocus={({ target }) => target.select()}
                        />
                    </>
                )}
            </div>
            <div className="grid gap-2">
                <Label htmlFor={id}>{t('answer')}</Label>
                <Textarea
                    id={id}
                    value={answer}
                    spellCheck={false}
                    placeholder={t('answerExample')}
                    className="max-h-52 min-h-28 resize-none font-mono text-sm font-normal"
                    onChange={({ target }) => {
                        setAnswer(target.value);
                        refuse(undefined);
                        onChange?.();
                    }}
                />
            </div>
            <FormError>
                {typeof refusal === 'string' ? (
                    t(`refusal.${refusal}`)
                ) : refusal ? (
                    <Issues lead={t('invalid')} issues={refusal} />
                ) : (
                    error
                )}
            </FormError>
            <MorphButton
                className="justify-self-start"
                disabled={!answer.trim()}
                phase={busy ? 'busy' : 'idle'}
                busyLabel={busyLabel ?? action}
                onClick={take}
            >
                {action}
            </MorphButton>
        </div>
    );
}

/** The fields that are wrong, by the names they have in the JSON. */
export function Issues({
    lead,
    issues,
}: {
    lead: string;
    issues: ImportIssue[];
}) {
    const t = useTranslations('content.import');
    return (
        <>
            {lead}
            <ul className="grid gap-1">
                {issues.slice(0, shownIssues).map(({ path, reason }, i) => (
                    <li key={i} className="[overflow-wrap:anywhere]">
                        {path && <code>{path}</code>}
                        {path && ': '}
                        {t(`reason.${reason}`)}
                    </li>
                ))}
            </ul>
            {issues.length > shownIssues &&
                t('more', { count: issues.length - shownIssues })}
        </>
    );
}
