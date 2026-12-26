import {
    BellPlus,
    BellRing,
    CalendarClock,
    FileText,
    MoreHorizontal,
    Plus,
    Repeat,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState } from 'react';
import { ListState } from '@/components/list-state';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { Plan } from '../api/plans';
import type { Room } from '../api/rooms';
import { useMinute } from '../hooks/use-minute';
import { usePlanActions, usePlans } from '../hooks/use-plans';
import { PlanForm } from './plan-form';
import { PlanScores } from './plan-scores';

type Open = { type: 'edit'; plan?: Plan } | { type: 'drop'; plan: Plan };

const addId = 'plan-add';
const menuId = (plan: Plan) => `plan-${plan.id}`;

/** When the room studies together, and the scores of a test they all take. */
export function PlansCard({ room }: { room: Room }) {
    const t = useTranslations('room.plans');
    const plans = usePlans(room.id);
    const { drop } = usePlanActions(room.id);
    const [open, setOpen] = useState<Open | null>(null);
    const giveBack = (event: Event) => {
        event.preventDefault();
        const from = open?.plan ? menuId(open.plan) : addId;
        (
            document.getElementById(from) ?? document.getElementById(addId)
        )?.focus();
    };
    return (
        <Card className="enter">
            <CardHeader>
                <CardTitle>
                    <h2 className="text-xl">{t('title')}</h2>
                </CardTitle>
                <CardDescription>{t('text')}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4">
                <ListState query={plans} rows={1}>
                    {(list) =>
                        list.length ? (
                            <ul className="grid gap-3">
                                {list.map((plan) => (
                                    <PlanRow
                                        key={plan.id}
                                        plan={plan}
                                        room={room}
                                        onOpen={(type) =>
                                            setOpen({ type, plan })
                                        }
                                    />
                                ))}
                            </ul>
                        ) : (
                            <p className="text-muted-foreground text-sm font-semibold text-pretty">
                                {t(room.host ? 'noneHost' : 'none')}
                            </p>
                        )
                    }
                </ListState>
                {room.host && (
                    <Button
                        id={addId}
                        variant="outline"
                        className="justify-self-start"
                        onClick={() => setOpen({ type: 'edit' })}
                    >
                        <Plus aria-hidden />
                        {t('add')}
                    </Button>
                )}
            </CardContent>
            <Dialog
                open={open?.type === 'edit'}
                onOpenChange={() => setOpen(null)}
            >
                <DialogContent
                    closeLabel={t('close')}
                    onCloseAutoFocus={giveBack}
                >
                    <PlanForm
                        roomId={room.id}
                        plan={open?.plan}
                        onDone={() => setOpen(null)}
                    />
                </DialogContent>
            </Dialog>
            <AlertDialog
                open={open?.type === 'drop'}
                onOpenChange={() => setOpen(null)}
            >
                <AlertDialogContent onCloseAutoFocus={giveBack}>
                    <AlertDialogHeader>
                        <AlertDialogTitle className="break-words">
                            {t('dropTitle', { title: open?.plan?.title ?? '' })}
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {t('dropText')}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>{t('keep')}</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={() => drop.mutate(open!.plan!.id)}
                        >
                            {t('drop')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </Card>
    );
}

function PlanRow({
    plan,
    room,
    onOpen,
}: {
    plan: Plan;
    room: Room;
    onOpen: (type: Open['type']) => void;
}) {
    const t = useTranslations('room.plans');
    const locale = useLocale();
    const now = useMinute();
    const { remind } = usePlanActions(room.id);
    const { id, title, repeats, test, reminding } = plan;
    const [from, to] = [new Date(plan.startsAt), new Date(plan.endsAt)];
    const over = to.getTime() <= now;
    const running = !over && from.getTime() <= now;
    const when = new Intl.DateTimeFormat(locale, {
        weekday: 'long',
        day: 'numeric',
        month: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    }).formatRange(from, to);
    return (
        <li className="bg-muted grid gap-3 rounded-2xl p-4">
            <div className="flex items-start gap-2">
                <div className="grid min-w-0 flex-1 gap-1">
                    <h3 className="font-bold break-words">{title}</h3>
                    <p className="text-muted-foreground flex items-start gap-1.5 text-sm">
                        <CalendarClock
                            aria-hidden
                            className="mt-0.5 size-4 shrink-0"
                        />
                        <time
                            dateTime={plan.startsAt}
                            className="first-letter:uppercase"
                        >
                            {when}
                        </time>
                    </p>
                    {repeats !== 'NONE' && (
                        <p className="text-muted-foreground flex items-center gap-1.5 text-sm">
                            <Repeat aria-hidden className="size-4 shrink-0" />
                            {t(`repeat.${repeats}`)}
                        </p>
                    )}
                </div>
                {running && <Badge>{t('running')}</Badge>}
                {over && <Badge variant="secondary">{t('over')}</Badge>}
                {room.host && (
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                id={menuId(plan)}
                                size="icon"
                                variant="ghost"
                                className="-mt-2 -mr-2"
                                aria-label={t('actions', { title })}
                            >
                                <MoreHorizontal aria-hidden />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                            align="end"
                            aria-labelledby={menuId(plan)}
                        >
                            <DropdownMenuItem onSelect={() => onOpen('edit')}>
                                {t('edit')}
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => onOpen('drop')}>
                                {t('drop')}
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                )}
            </div>
            <div className="flex flex-wrap gap-2">
                {!over && (
                    <Button
                        size="sm"
                        variant={reminding ? 'secondary' : 'outline'}
                        aria-pressed={reminding}
                        aria-label={t('remindOf', { title })}
                        disabled={remind.isPending}
                        onClick={() =>
                            remind.mutate({ id, wanted: !reminding })
                        }
                    >
                        {reminding ? (
                            <BellRing aria-hidden />
                        ) : (
                            <BellPlus aria-hidden />
                        )}
                        {t(reminding ? 'reminding' : 'remind')}
                    </Button>
                )}
                {test?.title && (
                    <Button
                        size="sm"
                        variant="outline"
                        className="h-auto min-h-9 max-w-full whitespace-normal"
                        asChild
                    >
                        <Link href={`/practice/${test.id}`}>
                            <FileText aria-hidden />
                            <span className="min-w-0 text-left break-words">
                                {t('openTest', { title: test.title })}
                            </span>
                        </Link>
                    </Button>
                )}
            </div>
            {test && plan.boardSince && (
                <PlanScores roomId={room.id} plan={plan} />
            )}
        </li>
    );
}
