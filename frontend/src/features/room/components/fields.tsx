import { useTranslations } from 'next-intl';
import type { ComponentProps, ReactNode } from 'react';
import {
    FormControl,
    FormDescription,
    FormField,
    FormItem,
    FormLabel,
    useFormField,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';

function FieldError(values: Record<string, string | number>) {
    const { error, formMessageId } = useFormField();
    const t = useTranslations('room.validation');
    if (!error?.message) return null;
    return (
        <p
            id={formMessageId}
            role="alert"
            className="text-destructive animate-in fade-in slide-in-from-top-1 text-sm font-semibold"
        >
            {t(error.message as 'range', values as { min: number })}
        </p>
    );
}

/** A labelled input of the form around it. `as` swaps the input, a range goes into the message. */
export function Field({
    name,
    label,
    hint,
    as: Control = Input,
    ...props
}: Omit<ComponentProps<'input'>, 'name'> & {
    name: string;
    label: string;
    hint?: ReactNode;
    as?: React.ElementType;
}) {
    return (
        <FormField
            name={name}
            render={({ field }) => (
                <FormItem>
                    <FormLabel>{label}</FormLabel>
                    <FormControl>
                        <Control {...props} {...field} />
                    </FormControl>
                    {hint && <FormDescription>{hint}</FormDescription>}
                    <FieldError
                        min={Number(props.min)}
                        max={Number(props.max)}
                    />
                </FormItem>
            )}
        />
    );
}

export function SwitchField({
    name,
    label,
    hint,
}: {
    name: string;
    label: string;
    hint?: string;
}) {
    return (
        <FormField
            name={name}
            render={({ field }) => (
                <FormItem className="flex items-start justify-between gap-4">
                    <div className="grid gap-1">
                        <FormLabel>{label}</FormLabel>
                        {hint && <FormDescription>{hint}</FormDescription>}
                    </div>
                    <FormControl>
                        <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                        />
                    </FormControl>
                </FormItem>
            )}
        />
    );
}
