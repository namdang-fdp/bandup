import {
    ChevronLeft,
    ChevronRight,
    Eye,
    Pencil,
    Plus,
    Trash2,
    UsersRound,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { ListState } from '@/components/list-state';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { useAccount } from '@/lib/auth/use-account';
import { cn } from '@/lib/utils';
import type { Task } from '../api/study';
import { useSharedTasks, useTaskActions, useTasks } from '../hooks/use-tasks';
import { addDays, dayText, today } from '../utils/day';

const longest = 120;

/** What the learner wants to get done, day by day, and what the others in the room show. */
export function TasksCard({ roomId }: { roomId: string | null }) {
    const t = useTranslations('room.tasks');
    const locale = useLocale();
    const { profile } = useAccount();
    const now = today(profile.timezone);
    const [day, open] = useState(now);
    const tasks = useTasks(day);
    const actions = useTaskActions(day);
    const [title, type] = useState('');
    const input = useRef<HTMLInputElement>(null);
    const done = tasks.data?.filter((task) => task.done).length ?? 0;
    return (
        <Card className="enter">
            <CardHeader>
                <CardTitle>
                    <h2 className="text-xl">{t('title')}</h2>
                </CardTitle>
                <CardDescription>
                    {tasks.data?.length
                        ? t('done', { done, all: tasks.data.length })
                        : t('private')}
                </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4">
                <div className="flex items-center justify-between gap-2">
                    <Button
                        size="icon"
                        variant="ghost"
                        aria-label={t('before')}
                        onClick={() => open(addDays(day, -1))}
                    >
                        <ChevronLeft aria-hidden className="size-5" />
                    </Button>
                    <button
                        type="button"
                        className="focus-visible:ring-ring/50 min-w-0 truncate rounded-full px-3 py-1 text-sm font-bold outline-none first-letter:uppercase focus-visible:ring-[3px]"
                        onClick={() => open(now)}
                        aria-live="polite"
                    >
                        {day === now ? t('today') : dayText(day, locale)}
                    </button>
                    <Button
                        size="icon"
                        variant="ghost"
                        aria-label={t('after')}
                        onClick={() => open(addDays(day, 1))}
                    >
                        <ChevronRight aria-hidden className="size-5" />
                    </Button>
                </div>
                <ListState query={tasks} rows={1}>
                    {(list) =>
                        list.length > 0 && (
                            <ul className="grid gap-1">
                                {list.map((task) => (
                                    <Row
                                        key={task.id}
                                        task={task}
                                        roomId={roomId}
                                        actions={actions}
                                    />
                                ))}
                            </ul>
                        )
                    }
                </ListState>
                <form
                    className="flex gap-2"
                    onSubmit={(event) => {
                        event.preventDefault();
                        const text = title.trim();
                        if (!text || actions.add.isPending) return;
                        actions.add.mutate(
                            { title: text, day, roomId: null },
                            {
                                onSuccess: () => {
                                    type('');
                                    input.current?.focus();
                                },
                            },
                        );
                    }}
                >
                    <Input
                        ref={input}
                        value={title}
                        maxLength={longest}
                        aria-label={t('new')}
                        placeholder={t('new')}
                        autoComplete="off"
                        onChange={({ target }) => type(target.value)}
                    />
                    <Button
                        type="submit"
                        size="icon"
                        aria-label={t('add')}
                        disabled={!title.trim() || actions.add.isPending}
                    >
                        <Plus aria-hidden className="size-5" />
                    </Button>
                </form>
                {roomId && <Shared roomId={roomId} />}
            </CardContent>
        </Card>
    );
}

function Row({
    task,
    roomId,
    actions: { save, remove },
}: {
    task: Task;
    roomId: string | null;
    actions: ReturnType<typeof useTaskActions>;
}) {
    const t = useTranslations('room.tasks');
    const [editing, edit] = useState(false);
    const shown = roomId !== null && task.roomId === roomId;
    const named = { title: task.title };
    if (editing)
        return (
            <li>
                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        const title = new FormData(event.currentTarget)
                            .get('title')!
                            .toString()
                            .trim();
                        if (title && title !== task.title)
                            save.mutate({ ...task, title });
                        edit(false);
                    }}
                >
                    <Input
                        autoFocus
                        name="title"
                        defaultValue={task.title}
                        maxLength={longest}
                        aria-label={t('edit', named)}
                        onBlur={({ currentTarget }) =>
                            currentTarget.form?.requestSubmit()
                        }
                        onKeyDown={({ key }) => key === 'Escape' && edit(false)}
                    />
                </form>
            </li>
        );
    return (
        <li className="group hover:bg-accent has-focus-visible:bg-accent flex min-h-11 items-center gap-1 rounded-2xl pl-2">
            <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 py-2">
                <Checkbox
                    checked={task.done}
                    onCheckedChange={(done) =>
                        save.mutate({ ...task, done: done === true })
                    }
                />
                <span
                    className={cn(
                        'min-w-0 break-words',
                        task.done && 'text-muted-foreground line-through',
                    )}
                >
                    {task.title}
                </span>
            </label>
            {roomId && (
                <Button
                    size="icon"
                    variant="ghost"
                    aria-pressed={shown}
                    aria-label={t('show', named)}
                    title={t(shown ? 'shown' : 'hidden')}
                    className={cn(
                        'size-9',
                        shown ? 'text-brand-text' : 'text-muted-foreground',
                    )}
                    onClick={() =>
                        save.mutate({ ...task, roomId: shown ? null : roomId })
                    }
                >
                    {shown ? <UsersRound aria-hidden /> : <Eye aria-hidden />}
                </Button>
            )}
            <Button
                size="icon"
                variant="ghost"
                className="text-muted-foreground size-9"
                aria-label={t('edit', named)}
                onClick={() => edit(true)}
            >
                <Pencil aria-hidden />
            </Button>
            <Button
                size="icon"
                variant="ghost"
                className="text-muted-foreground size-9"
                aria-label={t('remove', named)}
                onClick={() => remove.mutate(task.id)}
            >
                <Trash2 aria-hidden />
            </Button>
        </li>
    );
}

function Shared({ roomId }: { roomId: string }) {
    const t = useTranslations('room.tasks');
    const { session } = useAccount();
    const { data } = useSharedTasks(roomId);
    const others = data?.filter(({ userId }) => userId !== session.id) ?? [];
    if (!others.length) return null;
    const people = Map.groupBy(others, ({ userId }) => userId);
    return (
        <div className="grid gap-3 border-t pt-4">
            <h3 className="font-bold">{t('others')}</h3>
            {[...people.values()].map((tasks) => (
                <div key={tasks[0].userId} className="grid gap-1">
                    <p className="text-muted-foreground truncate text-sm font-bold">
                        {tasks[0].displayName}
                    </p>
                    <ul className="grid gap-1 text-sm">
                        {tasks.map((task) => (
                            <li
                                key={task.id}
                                className={cn(
                                    'break-words',
                                    task.done &&
                                        'text-muted-foreground line-through',
                                )}
                            >
                                {task.title}
                                {task.done && (
                                    <span className="sr-only">
                                        {` (${t('finished')})`}
                                    </span>
                                )}
                            </li>
                        ))}
                    </ul>
                </div>
            ))}
        </div>
    );
}
