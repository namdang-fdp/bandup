'use client';

import { Peek } from '@doan-labs/peek';
import { Search } from 'lucide-react';
import { useNow, useTranslations } from 'next-intl';
import Link from 'next/link';
import { known, Pager, useListFilters } from '@/components/list-filters';
import { ListState } from '@/components/list-state';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { Workspace } from '@/components/workspace';
import type { PersonRow } from '../api/admin';
import { usePeople } from '../hooks/use-admin-data';
import { useFormats } from '../utils/format';

const size = 20;
const choices = {
    plan: ['PAID', 'FREE'],
    seen: ['active-1', 'active-7', 'active-30', 'away-7', 'away-30'],
    status: ['ACTIVE', 'SUSPENDED', 'DELETED'],
    role: ['ADMIN', 'CONTENT_REVIEWER'],
} as const;
type Filter = keyof typeof choices;

/** Everybody with an account. The filters are one bar and live in the address. */
export function PeoplePage() {
    const t = useTranslations('admin.people');
    const filters = useListFilters();
    const chosen = <Name extends Filter>(name: Name) =>
        known(filters.params.get(name), [...choices[name]]);
    const [seen, days] = chosen('seen')?.split('-') ?? [];
    const people = usePeople({
        q: filters.title || undefined,
        plan: chosen('plan'),
        status: chosen('status'),
        role: chosen('role'),
        active: seen === 'active' ? Number(days) : undefined,
        away: seen === 'away' ? Number(days) : undefined,
        page: filters.page,
        size,
    });
    const names = Object.keys(choices) as Filter[];
    const filtered = !!filters.title || names.some((name) => chosen(name));
    return (
        <Workspace
            wide
            title={t('title')}
            description={
                people.data && t('count', { count: people.data.meta.total })
            }
        >
            <div
                role="search"
                className="bg-card focus-within:ring-ring/50 flex flex-wrap items-center gap-y-1 rounded-3xl p-1.5 shadow-sm focus-within:ring-[3px] lg:rounded-full"
            >
                <div className="flex h-11 min-w-64 flex-1 items-center pl-3">
                    <Search
                        aria-hidden
                        className="text-muted-foreground size-5 shrink-0"
                    />
                    <Input
                        type="search"
                        value={filters.typed}
                        maxLength={200}
                        aria-label={t('search')}
                        placeholder={t('search')}
                        className="h-full min-w-0 flex-1 border-0 bg-transparent px-3 focus-visible:ring-0"
                        onChange={({ target }) => filters.search(target.value)}
                    />
                </div>
                <div className="flex max-w-full min-w-0 overflow-x-auto">
                    {names.map((name) => (
                        <Select
                            key={name}
                            value={chosen(name) ?? 'ALL'}
                            onValueChange={(next) =>
                                filters.filter({
                                    [name]: next === 'ALL' ? undefined : next,
                                })
                            }
                        >
                            <SelectTrigger
                                aria-label={t(`${name}.label`)}
                                className="data-[state=open]:bg-accent hover:bg-accent h-11 rounded-full border-0 bg-transparent font-semibold shadow-none"
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent align="end">
                                <SelectItem value="ALL">
                                    {t(`${name}.ALL`)}
                                </SelectItem>
                                {choices[name].map((value) => (
                                    <SelectItem key={value} value={value}>
                                        {t(`${name}.${value}` as 'plan.PAID')}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    ))}
                </div>
            </div>
            <ListState query={people}>
                {({ data, meta }) =>
                    data.length ? (
                        <>
                            <Card aria-busy={people.isPlaceholderData}>
                                <CardContent>
                                    <People people={data} />
                                </CardContent>
                            </Card>
                            <Pager
                                filters={filters}
                                total={meta.total}
                                size={size}
                            />
                        </>
                    ) : (
                        <Card className="items-center gap-4 px-6 py-12 text-center">
                            <p className="text-lg font-bold">{t('none')}</p>
                            {filtered && (
                                <Button
                                    variant="outline"
                                    onClick={() => filters.clear()}
                                >
                                    {t('clear')}
                                </Button>
                            )}
                        </Card>
                    )
                }
            </ListState>
        </Workspace>
    );
}

function People({ people }: { people: PersonRow[] }) {
    const t = useTranslations('admin.people');
    const { ago, date, span } = useFormats();
    const now = useNow({ updateInterval: 60_000 });
    return (
        <Table className="text-[0.9375rem]">
            <TableHeader>
                <TableRow>
                    <TableHead>{t('column.person')}</TableHead>
                    <TableHead>{t('column.plan')}</TableHead>
                    <TableHead>{t('column.seen')}</TableHead>
                    <TableHead className="text-right">
                        {t('column.time')}
                    </TableHead>
                    <TableHead className="pl-8">{t('column.joined')}</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {people.map((person) => (
                    <TableRow key={person.id} className="relative">
                        <TableCell>
                            <span className="flex items-center gap-3">
                                <Peek
                                    name={person.id}
                                    size={40}
                                    square={false}
                                    title={false}
                                    className="shrink-0"
                                />
                                <span className="min-w-0">
                                    {/* The whole row opens the person. */}
                                    <Link
                                        href={`/admin/users/${person.id}`}
                                        className="focus-visible:after:ring-ring/50 font-bold outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-[3px]"
                                    >
                                        {person.name}
                                    </Link>
                                    <PersonBadges person={person} />
                                    <span className="text-muted-foreground block">
                                        {person.email ?? t('noEmail')}
                                    </span>
                                </span>
                            </span>
                        </TableCell>
                        <TableCell>
                            {person.planCode && person.planCode !== 'FREE'
                                ? (planNames[person.planCode] ??
                                  person.planCode)
                                : t('plan.FREE')}
                        </TableCell>
                        <TableCell>
                            {person.seenAt
                                ? ago(person.seenAt, now)
                                : t('never')}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                            {person.seconds ? span(person.seconds) : '—'}
                        </TableCell>
                        <TableCell className="pl-8 tabular-nums">
                            {date(person.joinedAt)}
                        </TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    );
}

/** Names of products, the same in every language. */
const planNames: Record<string, string> = {
    PRO_LITE: 'Pro Lite',
    PRO: 'Pro',
    PRO_MAX: 'Pro Max',
    PRO_LIFETIME: 'Pro Lifetime',
};

/** What sets an account apart. An ordinary one has nothing. */
export function PersonBadges({ person }: { person: PersonRow }) {
    const t = useTranslations('admin.people');
    return (
        <>
            {person.roles.includes('ADMIN') && (
                <Badge variant="secondary" className="ml-2">
                    {t('role.ADMIN')}
                </Badge>
            )}
            {person.roles.includes('CONTENT_REVIEWER') && (
                <Badge variant="secondary" className="ml-2">
                    {t('role.CONTENT_REVIEWER')}
                </Badge>
            )}
            {person.status !== 'ACTIVE' && (
                <Badge className="bg-destructive-soft text-destructive ml-2">
                    {t(
                        person.status === 'DELETED'
                            ? 'status.DELETED'
                            : 'status.SUSPENDED',
                    )}
                </Badge>
            )}
        </>
    );
}
