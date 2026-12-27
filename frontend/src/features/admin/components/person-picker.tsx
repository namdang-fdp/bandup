'use client';

import { Peek } from '@doan-labs/peek';
import { Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useLater } from '@/lib/hooks/use-later';
import type { PersonRow } from '../api/admin';
import { usePeople } from '../hooks/use-admin-data';

/** Finds somebody by name or address. */
export function PersonPicker({
    onPick,
}: {
    onPick: (person: PersonRow) => void;
}) {
    const t = useTranslations('admin.picker');
    const id = useId();
    const [typed, type] = useState('');
    const q = useLater(typed.trim());
    const people = usePeople({ q, size: 5 }, q.length > 1);
    const found = q.length > 1 ? people.data?.data : undefined;
    return (
        <div className="grid gap-2">
            <div className="bg-muted focus-within:ring-ring/50 flex h-12 items-center rounded-full pl-4 focus-within:ring-[3px]">
                <Search
                    aria-hidden
                    className="text-muted-foreground size-5 shrink-0"
                />
                <Input
                    id={id}
                    type="search"
                    value={typed}
                    maxLength={200}
                    autoComplete="off"
                    aria-label={t('label')}
                    placeholder={t('label')}
                    className="h-full border-0 bg-transparent px-3 shadow-none focus-visible:ring-0"
                    onChange={({ target }) => type(target.value)}
                />
            </div>
            <div aria-live="polite">
                {found && !found.length && (
                    <p className="text-muted-foreground px-4 py-2 font-semibold">
                        {t('none')}
                    </p>
                )}
                {!!found?.length && (
                    <ul className="grid">
                        {found.map((person) => (
                            <li key={person.id}>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    className="h-auto w-full justify-start gap-3 rounded-2xl px-3 py-2 text-left"
                                    onClick={() => {
                                        onPick(person);
                                        type('');
                                    }}
                                >
                                    <Peek
                                        name={person.id}
                                        size={36}
                                        square={false}
                                        title={false}
                                        className="shrink-0"
                                    />
                                    <span className="min-w-0">
                                        <span className="block truncate font-bold">
                                            {person.name}
                                        </span>
                                        <span className="text-muted-foreground block truncate font-medium">
                                            {person.email ?? t('noEmail')}
                                        </span>
                                    </span>
                                </Button>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </div>
    );
}
