import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useAccount } from '@/lib/auth/use-account';
import { useTaskActions, useTasks } from '../hooks/use-tasks';
import { today } from '../utils/day';

/** The one thing to do now: the first of today's tasks that is not done. */
export function NowTask() {
    const t = useTranslations('room.tasks');
    const { profile } = useAccount();
    const day = today(profile.timezone);
    const tasks = useTasks(day);
    const { add, save } = useTaskActions(day);
    const [title, type] = useState('');
    if (!tasks.data) return <div className="h-12" />;
    const task = tasks.data.find(({ done }) => !done);
    if (task)
        return (
            <div
                key={task.id}
                className="animate-in fade-in flex min-h-12 max-w-full items-center gap-3 px-4"
            >
                <button
                    type="button"
                    aria-label={t('finish', { title: task.title })}
                    title={t('finish', { title: task.title })}
                    className="group/done relative grid size-7 shrink-0 place-items-center rounded-full border-2 border-white outline-none after:absolute after:-inset-2 hover:bg-white focus-visible:ring-[3px] focus-visible:ring-white/70"
                    onClick={() => save.mutate({ ...task, done: true })}
                >
                    <Check
                        aria-hidden
                        className="text-foreground size-4 opacity-0 group-hover/done:opacity-100"
                    />
                </button>
                <p className="line-clamp-2 min-w-0 text-xl font-bold break-words">
                    {task.title}
                </p>
            </div>
        );
    return (
        <form
            className="flex min-h-12 w-full max-w-md items-center px-4 transition-opacity duration-700 group-data-quiet/study:opacity-0 has-focus-visible:opacity-100!"
            onSubmit={(event) => {
                event.preventDefault();
                const text = title.trim();
                if (!text || add.isPending) return;
                add.mutate(
                    { title: text, day, roomId: null },
                    { onSuccess: () => type('') },
                );
            }}
        >
            <input
                value={title}
                maxLength={120}
                aria-label={t('now')}
                placeholder={t('now')}
                autoComplete="off"
                enterKeyHint="done"
                className="w-full border-b-2 border-white/40 bg-transparent py-1.5 text-center text-lg font-semibold outline-none placeholder:text-white/80 focus-visible:border-white"
                onChange={({ target }) => type(target.value)}
            />
        </form>
    );
}
