import { useTranslations } from 'next-intl';
import { useId, useState, type ReactNode } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { MorphButton } from '@/components/ui/morph-button';
import { Textarea } from '@/components/ui/textarea';
import { useErrorMessage } from '@/lib/hooks/use-error-message';

const maxLength = 2000;

/** Writes or changes a comment. The words stay in the field until Spring has them. */
export function CommentForm({
    label,
    submit,
    start = '',
    busy,
    error,
    autoFocus,
    onSubmit,
    onCancel,
    children,
}: {
    label: string;
    submit: string;
    start?: string;
    busy: boolean;
    error: unknown;
    autoFocus?: boolean;
    onSubmit: (text: string) => Promise<unknown>;
    onCancel?: () => void;
    /** More to choose, next to the button. */
    children?: ReactNode;
}) {
    const t = useTranslations('blog.comments');
    const message = useErrorMessage();
    const id = useId();
    const [text, write] = useState(start);
    const ready = !!text.trim() && text.trim() !== start;
    const send = () => {
        if (busy || !ready) return;
        onSubmit(text.trim()).then(
            () => write(start),
            // Shown below the field.
            () => {},
        );
    };
    return (
        <form
            className="grid gap-3"
            onSubmit={(event) => {
                event.preventDefault();
                send();
            }}
        >
            <Label htmlFor={id} className="sr-only">
                {label}
            </Label>
            <Textarea
                id={id}
                value={text}
                rows={2}
                maxLength={maxLength}
                autoFocus={autoFocus}
                placeholder={label}
                className="min-h-20"
                onChange={({ target }) => write(target.value)}
                onKeyDown={(event) => {
                    if (
                        event.key === 'Enter' &&
                        (event.ctrlKey || event.metaKey)
                    )
                        send();
                    if (event.key === 'Escape') onCancel?.();
                }}
            />
            <FormError>{!!error && message(error)}</FormError>
            <div className="flex flex-wrap items-center gap-2">
                {children}
                <span className="text-muted-foreground mr-auto text-sm tabular-nums">
                    {text.length > maxLength - 200 &&
                        t('left', { count: maxLength - text.length })}
                </span>
                {onCancel && (
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={onCancel}
                    >
                        {t('cancel')}
                    </Button>
                )}
                <MorphButton
                    type="submit"
                    size="sm"
                    disabled={!ready && !busy}
                    phase={busy ? 'busy' : 'idle'}
                    busyLabel={t('sending')}
                >
                    {submit}
                </MorphButton>
            </div>
        </form>
    );
}
