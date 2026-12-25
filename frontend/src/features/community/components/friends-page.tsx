'use client';

import { Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { LearnerAvatar } from '@/components/learner-avatar';
import { ListState } from '@/components/list-state';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Workspace } from '@/components/workspace';
import { useAccount } from '@/lib/auth/use-account';
import type { Friend } from '../api/friends';
import { useFriends, useLearnerSearch } from '../hooks/use-friends';
import { FriendActions } from './friend-actions';

const sections = [
    ['received', 'RECEIVED'],
    ['friends', 'FRIENDS'],
    ['sent', 'SENT'],
    ['blocked', 'BLOCKED'],
] as const;

/** Whom the learner knows, asked and blocked, and a way to find others. */
export function FriendsPage() {
    const t = useTranslations('community');
    const { profile } = useAccount();
    const list = useFriends();
    const lists = useRef<HTMLDivElement>(null);
    const focused = useRef(false);

    // The button that was pressed goes away with its row; the keyboard stays in the lists.
    useEffect(() => {
        if (focused.current && document.activeElement === document.body)
            lists.current?.focus({ preventScroll: true });
    }, [list.data]);

    return (
        <Workspace title={t('title')} description={t('shared')}>
            {profile.visible ? (
                <Finder />
            ) : (
                <Card className="enter">
                    <CardHeader>
                        <CardTitle>
                            <h2 className="text-xl">{t('hidden.title')}</h2>
                        </CardTitle>
                        <CardDescription>{t('hidden.text')}</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Button asChild>
                            <Link href="/account/settings">
                                {t('hidden.open')}
                            </Link>
                        </Button>
                    </CardContent>
                </Card>
            )}
            <div
                ref={lists}
                tabIndex={-1}
                className="grid gap-6 outline-none"
                onFocus={() => (focused.current = true)}
                // Losing a removed button does not blur, leaving for another field does.
                onBlur={({ relatedTarget }) => {
                    if (relatedTarget) focused.current = false;
                }}
            >
                <ListState query={list}>
                    {(friends) =>
                        sections.map(([title, relation]) => {
                            const rows = friends.filter(
                                (friend) => friend.relation === relation,
                            );
                            // Someone hidden cannot do what the empty list suggests.
                            if (
                                !rows.length &&
                                (relation !== 'FRIENDS' || !profile.visible)
                            )
                                return null;
                            return (
                                <Card key={relation} className="enter">
                                    <CardHeader>
                                        <CardTitle>
                                            <h2 className="text-xl">
                                                {t(title, {
                                                    count: rows.length,
                                                })}
                                            </h2>
                                        </CardTitle>
                                        {!rows.length && (
                                            <CardDescription>
                                                {t('empty')}
                                            </CardDescription>
                                        )}
                                    </CardHeader>
                                    {rows.length > 0 && (
                                        <CardContent>
                                            <Rows
                                                friends={rows}
                                                refetch={list.refetch}
                                            />
                                        </CardContent>
                                    )}
                                </Card>
                            );
                        })
                    }
                </ListState>
            </div>
        </Workspace>
    );
}

/** Searches while typing, by name, address or a pasted link. */
function Finder() {
    const t = useTranslations('community.search');
    const [typed, type] = useState('');
    const [text, search] = useState('');
    const found = useLearnerSearch(text);
    useEffect(() => {
        const timer = setTimeout(
            () => search(typed.replace(/^.*\/u\//, '').trim()),
            300,
        );
        return () => clearTimeout(timer);
    }, [typed]);
    const searching = text.length >= 3;
    return (
        <Card className="enter">
            <CardContent className="grid gap-4">
                <div role="search" className="grid gap-2">
                    <div className="focus-within:ring-ring/50 border-input flex h-12 items-center rounded-full border-2 pl-4 focus-within:ring-[3px]">
                        <Search
                            aria-hidden
                            className="text-muted-foreground size-5 shrink-0"
                        />
                        <Input
                            type="search"
                            value={typed}
                            maxLength={128}
                            aria-label={t('label')}
                            aria-describedby="friend-search-hint"
                            placeholder={t('placeholder')}
                            autoCapitalize="none"
                            autoComplete="off"
                            spellCheck={false}
                            className="h-full border-0 bg-transparent px-3 focus-visible:ring-0"
                            onChange={({ target }) => type(target.value)}
                        />
                    </div>
                    <p
                        id="friend-search-hint"
                        className="text-muted-foreground px-4 text-sm"
                    >
                        {t('hint')}
                    </p>
                </div>
                <p role="status" className="sr-only">
                    {searching &&
                        found.data &&
                        !found.isPlaceholderData &&
                        t('found', { count: found.data.length })}
                </p>
                {searching && (
                    <ListState query={found} rows={1}>
                        {(friends) =>
                            friends.length ? (
                                <Rows
                                    friends={friends}
                                    refetch={found.refetch}
                                />
                            ) : (
                                <p className="px-4">{t('none')}</p>
                            )
                        }
                    </ListState>
                )}
            </CardContent>
        </Card>
    );
}

function Rows({
    friends,
    refetch,
}: {
    friends: Friend[];
    refetch: () => Promise<{ data?: Friend[] }>;
}) {
    return (
        <ul className="divide-border divide-y">
            {friends.map((friend) => (
                <li
                    key={friend.id}
                    className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0"
                >
                    <Link
                        href={`/u/${friend.handle}`}
                        className="group focus-visible:ring-ring/50 flex min-w-0 flex-1 basis-56 items-center gap-3 rounded-2xl outline-none focus-visible:ring-[3px]"
                    >
                        <LearnerAvatar
                            id={friend.id}
                            url={friend.avatarUrl}
                            read={() =>
                                refetch().then(
                                    ({ data }) =>
                                        data?.find(({ id }) => id === friend.id)
                                            ?.avatarUrl ?? null,
                                )
                            }
                            size={48}
                            className="shrink-0"
                        />
                        <span className="grid min-w-0">
                            <span className="truncate text-lg font-bold group-hover:underline">
                                {friend.displayName}
                            </span>
                            <span className="text-muted-foreground truncate text-sm">
                                /u/{friend.handle}
                            </span>
                        </span>
                    </Link>
                    <div className="flex flex-wrap gap-2">
                        <FriendActions friend={friend} />
                    </div>
                </li>
            ))}
        </ul>
    );
}
