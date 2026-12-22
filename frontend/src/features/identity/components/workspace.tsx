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
import { useIdentity } from './preview';

export function Workspace({
    title,
    children,
}: {
    title: string;
    children: ReactNode;
}) {
    const { profile, t, locale, setLocale, signOut } = useIdentity();
    const [expanded, setExpanded] = useState(false);
    const path = usePathname();
    const items = [
        { href: '/account', label: t('Hồ sơ', 'Profile'), icon: UserRound },
        {
            href: '/account/security',
            label: t('Bảo mật', 'Security'),
            icon: ShieldCheck,
        },
        { href: '/admin/users', label: t('Người dùng', 'Users'), icon: Users },
    ];
    return (
        <div className="account-shell">
            <nav
                className={expanded ? 'rail expanded' : 'rail'}
                aria-label={t('Tài khoản', 'Account')}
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
                    aria-label={t('Thu gọn hoặc mở rộng', 'Toggle sidebar')}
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
                        aria-label={t('Menu tài khoản', 'Account menu')}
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
                            {t('English', 'Tiếng Việt')}
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={signOut}>
                            <LogOut />
                            {t('Đăng xuất', 'Sign out')}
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
