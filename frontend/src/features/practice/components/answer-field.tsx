import { Check, Strikethrough, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { Markdown } from '@/components/markdown';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import {
    choicesOf,
    fixedKeys,
    minWords,
    optionsOf,
    shapeOf,
} from '@/lib/exam/exam-structure';
import { cn } from '@/lib/utils';
import type { PaperGroup, PaperQuestion } from '../api/attempts';
import type { Answer } from '../utils/pending-answers';
import { countWords } from '../utils/questions';

/** What the API takes. */
const maxText = 20_000;

/** The place to answer one question, whatever its type. */
export function AnswerField({
    group,
    question,
    value,
    onChange,
    labelledBy,
    disabled = false,
    inline = false,
    struck = [],
    onStrike,
}: {
    group: PaperGroup;
    question: PaperQuestion;
    value?: Answer;
    onChange: (patch: Partial<Answer>) => void;
    /** The id of the element that holds the question. */
    labelledBy: string;
    disabled?: boolean;
    /** Stands in the middle of a sentence. */
    inline?: boolean;
    /** Options that were ruled out, which changes no answer. */
    struck?: string[];
    onStrike?: (key: string) => void;
}) {
    const t = useTranslations('practice.attempt');
    const content = useTranslations('content.answer');
    const { questionType: type } = group;
    const { choices = [], text = '' } = value ?? {};
    const shape = shapeOf(type);
    const named = ({ key, text }: { key: string; text: string | null }) => ({
        key,
        text: text ?? '',
    });
    const options = choicesOf(
        type,
        question.options.map(named),
        group.options.map(named),
    );
    const fixed = fixedKeys(type).length > 0;
    const clear = choices.length > 0 && !disabled && (
        <Button
            variant="ghost"
            size="icon"
            aria-label={t('clear')}
            title={t('clear')}
            onClick={() => onChange({ choices: [] })}
            className="text-muted-foreground"
        >
            <X aria-hidden="true" />
        </Button>
    );

    if (shape === 'OPEN') {
        const least = minWords(type);
        return (
            <div className="flex flex-1 flex-col gap-2">
                <Textarea
                    aria-labelledby={labelledBy}
                    value={text}
                    maxLength={maxText}
                    readOnly={disabled}
                    // The exam does not correct spelling either.
                    spellCheck={false}
                    autoCorrect="off"
                    lang="en"
                    onChange={({ target }) => onChange({ text: target.value })}
                    className="min-h-80 flex-1 resize-none px-5 py-4 text-[1.0625rem] leading-[1.75] font-medium"
                />
                <p className="text-muted-foreground flex flex-wrap gap-x-3 text-sm font-semibold">
                    <WordCount count={countWords(text)} least={least} />
                    {text.length >= maxText && (
                        <span role="status" className="text-warning font-bold">
                            {t('full')}
                        </span>
                    )}
                </p>
            </div>
        );
    }

    if (shape === 'TEXT' && !options.length)
        return (
            <Input
                type="text"
                aria-labelledby={labelledBy}
                value={text}
                maxLength={1000}
                disabled={disabled}
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                onChange={({ target }) => onChange({ text: target.value })}
                className={
                    inline
                        ? 'mx-1 my-0.5 inline-flex h-11 w-44 max-w-full'
                        : 'max-w-sm'
                }
            />
        );

    if (shape === 'TEXT' || optionsOf(type) === 'group')
        return (
            <div className="flex max-w-lg items-center gap-1">
                <Select
                    value={choices[0] ?? ''}
                    disabled={disabled}
                    // Radix also reports '' when the value it shows goes away.
                    onValueChange={(key) => key && onChange({ choices: [key] })}
                >
                    <SelectTrigger
                        aria-labelledby={labelledBy}
                        className="min-w-0 flex-1"
                    >
                        <SelectValue placeholder={t('choose')} />
                    </SelectTrigger>
                    <SelectContent className="max-w-[calc(100vw-2rem)]">
                        {options.map(({ key, text }, i) => (
                            <SelectItem
                                key={i}
                                value={key}
                                className="min-h-11 whitespace-normal"
                            >
                                {text ? `${key}. ${text}` : key}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                <span className="size-11 shrink-0">{clear}</span>
            </div>
        );

    /** What is chosen cannot be ruled out at the same time. */
    function choose(key: string, next: string[]) {
        if (struck.includes(key)) onStrike?.(key);
        onChange({ choices: next });
    }
    const line = (key: string, text: string, i: number, control: ReactNode) => (
        <div key={i} className="relative">
            <Label
                className={cn(
                    'bg-card has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-brand-soft has-[:focus-visible]:border-ring has-[:focus-visible]:ring-ring/50 min-h-12 gap-3 rounded-2xl border-2 px-3 py-2 text-base leading-normal font-medium transition-colors select-auto has-[:focus-visible]:ring-[3px]',
                    'has-[:enabled]:hover:border-ring has-[:disabled]:not-has-[[data-state=checked]]:opacity-55 has-[:enabled]:cursor-pointer',
                    // Room for the button at the end.
                    (shape === 'ONE' || onStrike) && 'pr-13',
                )}
            >
                {control}
                <span className="peer-data-[state=checked]:border-primary peer-data-[state=checked]:bg-primary peer-data-[state=checked]:text-primary-foreground grid size-7 shrink-0 place-items-center rounded-full border-2 text-sm font-extrabold transition-colors">
                    {!fixed && key.slice(0, 3)}
                </span>
                <span
                    className={cn(
                        'min-w-0 flex-1',
                        struck.includes(key) &&
                            'text-muted-foreground line-through decoration-2',
                    )}
                >
                    {fixed ? (
                        <span className="font-semibold">
                            {content(key as 'TRUE')}
                        </span>
                    ) : (
                        text && (
                            <Markdown className="font-medium">{text}</Markdown>
                        )
                    )}
                </span>
            </Label>
            <span className="absolute inset-y-0 right-1 flex items-center">
                {choices.includes(key)
                    ? shape === 'ONE' && clear
                    : onStrike &&
                      !disabled && (
                          <Tooltip>
                              <TooltipTrigger asChild>
                                  <Button
                                      variant="ghost"
                                      size="icon"
                                      aria-label={t('strike', {
                                          option: fixed
                                              ? content(key as 'TRUE')
                                              : key,
                                      })}
                                      aria-pressed={struck.includes(key)}
                                      onClick={() => onStrike(key)}
                                      className="text-muted-foreground aria-pressed:text-foreground"
                                  >
                                      <Strikethrough aria-hidden="true" />
                                  </Button>
                              </TooltipTrigger>
                              <TooltipContent>
                                  {t(
                                      struck.includes(key)
                                          ? 'unstrikeTip'
                                          : 'strikeTip',
                                  )}
                              </TooltipContent>
                          </Tooltip>
                      )}
            </span>
        </div>
    );

    if (shape === 'ONE')
        return (
            <RadioGroup
                aria-labelledby={labelledBy}
                value={choices[0] ?? ''}
                disabled={disabled}
                onValueChange={(key) => choose(key, [key])}
                className="gap-2"
            >
                {options.map(({ key, text }, i) =>
                    line(
                        key,
                        text,
                        i,
                        <RadioGroupItem value={key} className="peer sr-only" />,
                    ),
                )}
            </RadioGroup>
        );

    // Picking too many earns nothing, so it is not possible.
    const most = question.points;
    const enough = choices.length >= most;
    return (
        <div role="group" aria-labelledby={labelledBy} className="grid gap-2">
            <p
                aria-live="polite"
                className="text-muted-foreground text-sm font-semibold"
            >
                {t(enough ? 'enough' : 'pick', { count: most })}
            </p>
            {options.map(({ key, text }, i) =>
                line(
                    key,
                    text,
                    i,
                    <Checkbox
                        checked={choices.includes(key)}
                        disabled={
                            disabled || (enough && !choices.includes(key))
                        }
                        onCheckedChange={(on) =>
                            choose(
                                key,
                                on
                                    ? [...choices, key]
                                    : choices.filter((other) => other !== key),
                            )
                        }
                        className="peer sr-only"
                    />,
                ),
            )}
        </div>
    );
}

/** How far an essay is. Reaching what the task asks for is said aloud, and only the first time. */
function WordCount({ count, least }: { count: number; least: number | null }) {
    const t = useTranslations('practice.attempt');
    const enough = least !== null && count >= least;
    const [before, setBefore] = useState(enough);
    const [reached, setReached] = useState<'no' | 'now' | 'before'>('no');
    if (enough !== before) {
        setBefore(enough);
        if (enough && reached === 'no') setReached('now');
        // Without the text nobody comes across it later, when it may no longer be true.
        if (!enough && reached === 'now') setReached('before');
    }
    return (
        <>
            <span
                className={cn(
                    'text-foreground flex items-center gap-1 font-mono font-bold tabular-nums',
                    enough && 'text-success',
                )}
            >
                {least === null
                    ? t('words', { count })
                    : t('wordsOf', { count, least })}
                {enough && <Check aria-hidden="true" className="size-4" />}
            </span>
            <span role="status" className="sr-only">
                {reached === 'now' && t('wordsReached', { least: least! })}
            </span>
        </>
    );
}
