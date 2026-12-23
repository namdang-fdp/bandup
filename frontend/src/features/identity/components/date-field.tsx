'use client';

import { CalendarDays, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { enUS, vi } from 'react-day-picker/locale';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import {
    FormControl,
    FormField,
    FormItem,
    FormLabel,
} from '@/components/ui/form';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { fromIsoDate, toIsoDate } from '../utils/date';

export function DateField({ name, label }: { name: string; label: string }) {
    const t = useTranslations('identity');
    const locale = useLocale();
    const [open, setOpen] = useState(false);
    const today = new Date();
    return (
        <FormField
            name={name}
            render={({ field }) => {
                const chosen = fromIsoDate(field.value);
                return (
                    <FormItem>
                        <FormLabel>{label}</FormLabel>
                        <div className="flex gap-2">
                            <Popover open={open} onOpenChange={setOpen}>
                                <PopoverTrigger asChild>
                                    <FormControl>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            className={cn(
                                                'h-12 flex-1 justify-start rounded-2xl px-4 text-base font-semibold',
                                                !chosen &&
                                                    'text-muted-foreground',
                                            )}
                                        >
                                            <CalendarDays className="text-muted-foreground size-5" />
                                            {chosen
                                                ? chosen.toLocaleDateString(
                                                      locale,
                                                      { dateStyle: 'long' },
                                                  )
                                                : t('chooseDate')}
                                        </Button>
                                    </FormControl>
                                </PopoverTrigger>
                                <PopoverContent
                                    align="start"
                                    className="w-auto p-1"
                                >
                                    <Calendar
                                        mode="single"
                                        locale={locale === 'vi' ? vi : enUS}
                                        captionLayout="dropdown"
                                        formatters={{
                                            formatMonthDropdown: (month) =>
                                                month.toLocaleString(locale, {
                                                    month: 'long',
                                                }),
                                        }}
                                        startMonth={today}
                                        endMonth={
                                            new Date(
                                                today.getFullYear() + 5,
                                                11,
                                            )
                                        }
                                        disabled={{ before: today }}
                                        defaultMonth={chosen}
                                        selected={chosen}
                                        onSelect={(date) => {
                                            field.onChange(
                                                date ? toIsoDate(date) : '',
                                            );
                                            setOpen(false);
                                        }}
                                    />
                                </PopoverContent>
                            </Popover>
                            {chosen && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    aria-label={t('clearDate')}
                                    onClick={() => field.onChange('')}
                                >
                                    <X className="size-5" />
                                </Button>
                            )}
                        </div>
                    </FormItem>
                );
            }}
        />
    );
}
