'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import {
    Languages,
    LogOut,
    PanelLeft,
    ShieldCheck,
    UserRound,
    Users,
} from 'lucide-react';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { fontVariables } from '../fonts';
import { useAccount } from './session';

export function Workspace({
    title,
    children,
}: {
    title: string;
    children: ReactNode;
}) {
    const { session, profile, t, locale, setLocale, signOut } = useAccount();
    const [expanded, setExpanded] = useState(false);
    const path = usePathname();
    const items = [
        { href: '/account', label: t('profile'), icon: UserRound },
        {
            href: '/account/security',
            label: t('security'),
            icon: ShieldCheck,
        },
        { href: '/admin/users', label: t('users'), icon: Users },
    ].filter(
        (item) =>
            item.href !== '/admin/users' ||
            session.permissions.includes('user:manage'),
    );
    return (
        <div className="account-shell">
            <nav
                className={expanded ? 'rail expanded' : 'rail'}
                aria-label={t('account')}
            >
                <Link href="/">
                    <Image
                        src="/bandup-symbol-color.svg"
                        width={40}
                        height={40}
                        alt="BandUp"
                    />
                </Link>
                <button
                    aria-expanded={expanded}
                    aria-label={t('toggleSidebar')}
                    onClick={() => setExpanded(!expanded)}
                >
                    <PanelLeft />
                </button>
                {items.map(({ href, label, icon: Icon }) => (
                    <Link
                        href={href}
                        key={href}
                        aria-current={path === href ? 'page' : undefined}
                        aria-label={label}
                        title={label}
                    >
                        <Icon />
                        {expanded && <span>{label}</span>}
                    </Link>
                ))}
                <DropdownMenu>
                    <DropdownMenuTrigger
                        className="avatar"
                        aria-label={t('accountMenu')}
                    >
                        {profile.name.slice(0, 1).toUpperCase()}
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                        className={'identity account-menu ' + fontVariables}
                        sideOffset={6}
                    >
                        {items.map(({ href, label, icon: Icon }) => (
                            <DropdownMenuItem key={href} asChild>
                                <Link href={href}>
                                    <Icon />
                                    {label}
                                </Link>
                            </DropdownMenuItem>
                        ))}
                        <DropdownMenuItem
                            onSelect={() =>
                                setLocale(locale === 'vi' ? 'en' : 'vi')
                            }
                        >
                            <Languages />
                            {t('tiNgViT')}
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={signOut}>
                            <LogOut />
                            {t('signOut')}
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </nav>
            <main className="account-body">
                <h1>{title}</h1>
                {children}
            </main>
        </div>
    );
}
