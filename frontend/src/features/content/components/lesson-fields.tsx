import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { useFormContext } from 'react-hook-form';
import { chip } from '@/components/exam/exam-labels';
import { Segments } from '@/components/segments';
import { Checkbox } from '@/components/ui/checkbox';
import {
    FormControl,
    FormField,
    FormItem,
    FormLabel,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { lessonLevels, lessonTopics, type LessonForm } from '../schemas/lesson';

/** Everything about a lesson but its files and its transcript. */
export function LessonFields({ video }: { video: boolean }) {
    const t = useTranslations('content.lessons');
    const topics = useTranslations('practice.library.topic');
    const id = useId();
    const { control } = useFormContext<LessonForm>();
    const line = (name: 'title' | 'sourceName' | 'sourceUrl', max: number) => (
        <FormField
            control={control}
            name={name}
            render={({ field, fieldState }) => (
                <FormItem>
                    <FormLabel>{t(`field.${name}`)}</FormLabel>
                    <FormControl>
                        <Input
                            {...field}
                            maxLength={max}
                            type={name === 'sourceUrl' ? 'url' : 'text'}
                        />
                    </FormControl>
                    {fieldState.error && (
                        <p
                            role="alert"
                            className="text-destructive text-sm font-semibold"
                        >
                            {t(`invalid.${name}`)}
                        </p>
                    )}
                </FormItem>
            )}
        />
    );
    return (
        <>
            {line('title', 200)}
            <FormField
                control={control}
                name="topic"
                render={({ field }) => (
                    <div className="grid gap-2">
                        <p id={`${id}-topic`} className="text-sm font-bold">
                            {t('field.topic')}
                        </p>
                        <ToggleGroup
                            type="single"
                            aria-labelledby={`${id}-topic`}
                            value={field.value}
                            onValueChange={(next) =>
                                next && field.onChange(next)
                            }
                            className="flex-wrap gap-2"
                        >
                            {lessonTopics.map((code) => (
                                <ToggleGroupItem
                                    key={code}
                                    value={code}
                                    className={chip}
                                >
                                    {topics(code)}
                                </ToggleGroupItem>
                            ))}
                        </ToggleGroup>
                    </div>
                )}
            />
            <FormField
                control={control}
                name="level"
                render={({ field }) => (
                    <div className="grid justify-items-start gap-2">
                        <p className="text-sm font-bold">{t('field.level')}</p>
                        <Segments
                            label={t('field.level')}
                            value={field.value}
                            onChange={field.onChange}
                            items={lessonLevels.map((value) => ({
                                value,
                                text: value,
                            }))}
                        />
                    </div>
                )}
            />
            {line('sourceName', 200)}
            {line('sourceUrl', 1000)}
            {video && (
                <FormField
                    control={control}
                    name="burnedInCaptions"
                    render={({ field }) => (
                        <Label className="items-start gap-3 leading-snug font-semibold">
                            <Checkbox
                                checked={field.value}
                                onCheckedChange={field.onChange}
                                className="mt-0.5"
                            />
                            {t('field.burnedInCaptions')}
                        </Label>
                    )}
                />
            )}
        </>
    );
}
