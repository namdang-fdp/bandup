import { Eye } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, type ReactNode } from 'react';
import type { FieldPathByValue } from 'react-hook-form';
import { Markdown } from '@/components/markdown';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Toggle } from '@/components/ui/toggle';
import { cn } from '@/lib/utils';
import { useValue } from '../hooks/use-editor';
import type { TestForm } from '../utils/test-form';

/** A text of the form in Markdown, which can be looked at the way learners see it. */
export function MarkdownField({
    name,
    label,
    heading,
    actions,
    className,
}: {
    name: FieldPathByValue<TestForm, string>;
    label: string;
    /** Shown instead of the label, which is still read out. */
    heading?: ReactNode;
    actions?: ReactNode;
    /** For the text box, mostly its height. */
    className?: string;
}) {
    const t = useTranslations('content.editor');
    const id = useId();
    const [value, change] = useValue(name);
    const [shown, show] = useState(false);
    return (
        <div className="grid min-w-0 gap-1.5">
            <div className="flex min-h-9 items-center justify-between gap-2">
                {heading ?? <Label htmlFor={id}>{label}</Label>}
                <div className="flex shrink-0 items-center">
                    <Toggle
                        pressed={shown}
                        onPressedChange={show}
                        aria-label={t('preview', { label })}
                        title={t('preview', { label })}
                        className="text-muted-foreground hover:bg-accent hover:text-accent-foreground rounded-full"
                    >
                        <Eye />
                    </Toggle>
                    {actions}
                </div>
            </div>
            {shown ? (
                <div className="bg-muted min-h-12 rounded-2xl px-4 py-3">
                    {value.trim() ? (
                        <Markdown>{value}</Markdown>
                    ) : (
                        <p className="text-muted-foreground">{t('nothing')}</p>
                    )}
                </div>
            ) : (
                <Textarea
                    id={id}
                    aria-label={heading ? label : undefined}
                    value={value}
                    maxLength={50_000}
                    className={cn('max-h-[70dvh] resize-none', className)}
                    onChange={({ target }) => change(target.value)}
                />
            )}
        </div>
    );
}
