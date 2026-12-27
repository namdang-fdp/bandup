import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { ListState } from '@/components/list-state';
import { chip } from '@/components/exam/exam-labels';
import { Segments } from '@/components/segments';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { cn } from '@/lib/utils';
import type { Voice } from '../api/speaking';
import { useVoices, type VoiceSample } from '../hooks/use-voices';
import { regionOf, useVoiceText } from '../utils/voices';
import { PlayButton } from './play-button';

/** The accents of the two exams first, then the rest by their name. */
const FIRST = ['GB', 'US', 'AU', 'CA', 'NZ', 'IE'];
const rank = (locale: string) => {
    const at = FIRST.indexOf(regionOf(locale));
    return at < 0 ? FIRST.length : at;
};
type Gender = Voice['gender'] | 'ALL';

/** Every voice that Azure offers, to hear and to choose. */
export function VoiceList({
    value,
    sample,
    onChange,
    className,
}: {
    value: string;
    sample: VoiceSample;
    onChange: (code: string) => void;
    className?: string;
}) {
    const voices = useVoices();
    return (
        <ListState query={voices}>
            {(all) => (
                <Voices
                    all={all}
                    value={value}
                    sample={sample}
                    onChange={onChange}
                    className={className}
                />
            )}
        </ListState>
    );
}

function Voices({
    all,
    value,
    sample,
    onChange,
    className,
}: {
    all: Voice[];
    value: string;
    sample: VoiceSample;
    onChange: (code: string) => void;
    className?: string;
}) {
    const t = useTranslations('speaking.voice');
    const text = useVoiceText();
    const locales = [...new Set(all.map(({ locale }) => locale))].sort(
        (a, b) => rank(a) - rank(b) || a.localeCompare(b),
    );
    const [locale, setLocale] = useState(
        () => all.find(({ code }) => code === value)?.locale ?? locales[0],
    );
    const [gender, setGender] = useState<Gender>('ALL');
    const shown = all.filter(
        (voice) =>
            voice.locale === locale &&
            (gender === 'ALL' || voice.gender === gender),
    );

    // The chosen one may be below the fold. Only the list moves, never the page.
    const list = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const box = list.current;
        const on = box?.querySelector<HTMLElement>('[data-state=checked]');
        if (box && on)
            box.scrollTop =
                on.closest('label')!.offsetTop - box.clientHeight / 2;
    }, [locale]);

    return (
        <div className={cn('grid content-start gap-4', className)}>
            <div className="flex flex-wrap items-center gap-3">
                <ToggleGroup
                    type="single"
                    value={locale}
                    onValueChange={(next) => next && setLocale(next)}
                    aria-label={t('accents')}
                    className="flex-wrap justify-start gap-2"
                >
                    {locales.map((from) => (
                        <ToggleGroupItem
                            key={from}
                            value={from}
                            className={chip}
                        >
                            {text.accent(from)}
                        </ToggleGroupItem>
                    ))}
                </ToggleGroup>
                <Segments<Gender>
                    label={t('gender')}
                    value={gender}
                    items={[
                        { value: 'ALL', text: t('all') },
                        { value: 'FEMALE', text: t('female') },
                        { value: 'MALE', text: t('male') },
                    ]}
                    onChange={setGender}
                />
            </div>
            <RadioGroup
                ref={list}
                value={value}
                onValueChange={onChange}
                aria-label={t('label')}
                className="relative -m-1 grid max-h-[24rem] grid-cols-1 gap-2.5 overflow-y-auto p-1 sm:grid-cols-2"
            >
                {shown.map(({ code, name, gender: who }) => {
                    const on = code === value;
                    const playing =
                        sample.id === code && sample.state === 'playing';
                    return (
                        <label
                            key={code}
                            className={cn(
                                'bg-card has-focus-visible:ring-ring/50 relative flex cursor-pointer items-center gap-3 rounded-2xl border-2 p-2.5 transition-colors has-focus-visible:ring-[3px]',
                                on
                                    ? 'border-skill-speaking bg-skill-speaking-soft'
                                    : 'hover:border-ring',
                            )}
                        >
                            <PlayButton
                                sample={sample}
                                code={code}
                                name={name}
                            />
                            <span className="min-w-0 flex-1">
                                <span className="block truncate font-extrabold">
                                    {name}
                                </span>
                                <span className="text-muted-foreground block text-sm font-semibold">
                                    {t(who === 'FEMALE' ? 'female' : 'male')}
                                </span>
                            </span>
                            {playing && <Waves />}
                            <RadioGroupItem
                                value={code}
                                aria-label={name}
                                className="size-6 shrink-0 border-2 [&_svg]:size-3"
                            />
                        </label>
                    );
                })}
            </RadioGroup>
            {!shown.length && (
                <p className="text-muted-foreground font-semibold">
                    {t('none')}
                </p>
            )}
            <p role="status" className="text-destructive font-semibold">
                {sample.state === 'failed' && t('failed')}
            </p>
        </div>
    );
}

/** Somebody is speaking. */
function Waves() {
    return (
        <span aria-hidden className="flex h-5 items-center gap-[3px]">
            {[0, 1, 2, 3].map((i) => (
                <span
                    key={i}
                    style={{ animationDelay: `${i * 120}ms` }}
                    className="bg-skill-speaking animate-wave h-full w-[3px] rounded-full motion-reduce:animate-none"
                />
            ))}
        </span>
    );
}
