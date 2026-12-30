import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { MorphButton } from '@/components/ui/morph-button';
import { Switch } from '@/components/ui/switch';
import { ApiError } from '@/lib/api/errors';
import type { ExamCode } from '@/lib/exam/exam-structure';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { partsKey, useAttempts, useStart } from '../hooks/use-attempts';
import { usePartText } from '../hooks/use-part-text';
import {
    nameOf,
    numberOfPart,
    secondsOf,
    type StartUnit,
} from '../utils/parts';
import { OpenAttempt } from './open-attempt';

/** The parts of one skill of a test, to add or take away, and whether a clock runs. */
export function StartDialog({
    unit,
    examCode,
    onClose,
}: {
    unit: StartUnit;
    examCode: ExamCode;
    onClose: () => void;
}) {
    const t = useTranslations('practice');
    const content = useTranslations('content');
    const message = useErrorMessage();
    const queries = useQueryClient();
    const text = usePartText();
    const start = useStart();
    const { testId, title } = unit.test;
    const { skill } = unit.parts[0];
    const parts = unit.test.parts.filter((part) => part.skill === skill);
    const [chosen, choose] = useState(
        () => new Set(unit.parts.map(({ sectionId }) => sectionId)),
    );
    const [timed, setTimed] = useState(false);
    // No DialogTrigger opens this, so the card that did is remembered here.
    const [opener] = useState(() => document.activeElement as HTMLElement);
    const open = useAttempts({ testId, size: 20 }).data?.data.find(
        (attempt) =>
            attempt.testId === testId && attempt.status === 'IN_PROGRESS',
    );
    const taken = parts.filter(({ sectionId }) => chosen.has(sectionId));
    const limit = taken.reduce(
        (sum, part) => sum + secondsOf(examCode, part),
        0,
    );
    const closed =
        start.error instanceof ApiError && start.error.code === 'TEST_NOT_OPEN';
    return (
        <Dialog open onOpenChange={(next) => !next && onClose()}>
            <DialogContent
                aria-describedby={undefined}
                closeLabel={content('close')}
                onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    opener.focus();
                }}
            >
                <div className="pr-10">
                    <DialogTitle className="text-2xl break-words">
                        {title}
                    </DialogTitle>
                    <p className="text-muted-foreground text-sm font-semibold">
                        {content(`skill.${skill}`)}
                    </p>
                </div>
                {open && <OpenAttempt attempt={open} title={t('start.open')} />}
                <fieldset className="grid gap-2">
                    <legend className="mb-2 font-extrabold">
                        {t('list.youWill')}
                    </legend>
                    {parts.map((part) => {
                        const name = nameOf(part);
                        const label = text.label(skill, [
                            numberOfPart(part.partCode),
                        ]);
                        return (
                            <Label
                                key={part.sectionId}
                                className="has-data-[state=checked]:border-primary has-data-[state=checked]:bg-accent min-h-13 cursor-pointer gap-3 rounded-2xl border-2 px-4 py-2 text-base leading-normal select-auto"
                            >
                                <Checkbox
                                    checked={chosen.has(part.sectionId)}
                                    onCheckedChange={(on) => {
                                        const next = new Set(chosen);
                                        if (on === true)
                                            next.add(part.sectionId);
                                        else next.delete(part.sectionId);
                                        choose(next);
                                    }}
                                    className="size-6 rounded-lg border-2"
                                />
                                <span className="min-w-0 break-words">
                                    <span className="block font-extrabold">
                                        {name ?? label}
                                    </span>
                                    <span className="text-muted-foreground block text-sm font-semibold">
                                        {[
                                            name && label,
                                            text.minutes(examCode, [part]),
                                        ]
                                            .filter(Boolean)
                                            .join(' · ')}
                                    </span>
                                </span>
                            </Label>
                        );
                    })}
                </fieldset>
                <Label className="min-h-11 cursor-pointer gap-4 text-base leading-normal select-auto">
                    <span className="flex-1">
                        <span className="block font-extrabold">
                            {t('start.timer')}
                        </span>
                        <span className="text-muted-foreground block text-sm font-semibold">
                            {t('start.timerText', {
                                minutes: Math.round(limit / 60),
                            })}
                        </span>
                    </span>
                    <Switch
                        checked={timed}
                        onCheckedChange={setTimed}
                        aria-label={t('start.timer')}
                    />
                </Label>
                <FormError>{start.error && message(start.error)}</FormError>
                {closed ? (
                    <Button
                        size="lg"
                        onClick={() => {
                            void queries.invalidateQueries({
                                queryKey: partsKey,
                            });
                            onClose();
                        }}
                    >
                        {t('start.others')}
                    </Button>
                ) : (
                    <MorphButton
                        size="lg"
                        className="w-full whitespace-normal"
                        disabled={!taken.length}
                        // The next page is still loading after the attempt exists.
                        phase={
                            start.isPending || start.isSuccess ? 'busy' : 'idle'
                        }
                        busyLabel={t('start.starting')}
                        onClick={() =>
                            start.mutate({
                                testId,
                                sectionIds: taken.map(
                                    ({ sectionId }) => sectionId,
                                ),
                                ...(timed && {
                                    // The API takes a minute or more.
                                    timeLimitSeconds: Math.max(60, limit),
                                }),
                            })
                        }
                    >
                        {taken.length
                            ? t('list.startParts', {
                                  parts: text.labelOf(taken),
                              })
                            : t('list.chooseOne')}
                    </MorphButton>
                )}
            </DialogContent>
        </Dialog>
    );
}
