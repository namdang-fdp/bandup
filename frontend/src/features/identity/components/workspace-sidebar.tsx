'use client';

import {
    ChevronsUpDown,
    LogOut,
    PanelLeftClose,
    PanelLeftOpen,
    Settings,
    UserRound,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useRef } from 'react';
import { Logo } from '@/components/logo';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { BookTextIcon } from '@/components/ui/book-text';
import { BrainIcon } from '@/components/ui/brain';
import { ClipboardCheckIcon } from '@/components/ui/clipboard-check';
import { EarIcon } from '@/components/ui/ear';
import { HistoryIcon } from '@/components/ui/history';
import { HomeIcon } from '@/components/ui/home';
import { TrophyIcon } from '@/components/ui/trophy';
import { LayersIcon } from '@/components/ui/layers';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupLabel,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    useSidebar,
} from '@/components/ui/sidebar';
import { SparklesIcon } from '@/components/ui/sparkles';
import { SquarePenIcon } from '@/components/ui/square-pen';
import { TrendingUpIcon } from '@/components/ui/trending-up';
import type { UserIcon, UserIconHandle } from '@/components/ui/user';
import { UsersIcon } from '@/components/ui/users';
import { UsersRoundIcon } from '@/components/ui/users-round';
import { cn } from '@/lib/utils';
import { useAccount } from '@/lib/auth/use-account';
import { useChangeLocale } from '../hooks/use-change-locale';
import { useSignOut } from '../hooks/use-sign-out';
import { OtherLocaleItem } from './locale-switcher';
import { isSettings } from './settings-tabs';
import { UserAvatar } from './user-avatar';

/** Fades with the width instead of wrapping while the sidebar folds. */
const label =
    'min-w-0 flex-1 truncate text-left transition-opacity duration-200 group-data-[collapsible=icon]:opacity-0 motion-reduce:transition-none';

export function WorkspaceSidebar() {
    const t = useTranslations('identity');
    const home = useTranslations('home');
    const league = useTranslations('league');
    const library = useTranslations('practice.library');
    const lessons = useTranslations('content.lessons');
    const { session } = useAccount();
    const path = usePathname();
    const may = (permission: string) =>
        session.permissions.includes(permission);
    const groups = [
        {
            key: 'learn' as const,
            items: [
                { href: '/home', text: home('title'), icon: HomeIcon },
                { href: '/practice', text: t('practice'), icon: BookTextIcon },
                { href: '/listening', text: library('title'), icon: EarIcon },
                { href: '/attempts', text: t('history'), icon: HistoryIcon },
                {
                    href: '/progress',
                    text: t('progress'),
                    icon: TrendingUpIcon,
                },
                { href: '/review', text: t('review'), icon: BrainIcon },
                { href: '/decks', text: t('decks'), icon: LayersIcon },
                {
                    href: '/achievements',
                    text: t('achievements'),
                    icon: SparklesIcon,
                },
                { href: '/league', text: league('title'), icon: TrophyIcon },
                { href: '/friends', text: t('friends'), icon: UsersRoundIcon },
            ],
        },
        {
            key: 'write' as const,
            items: may('content:write')
                ? [
                      {
                          href: '/my/tests',
                          text: t('myTests'),
                          icon: SquarePenIcon,
                      },
                  ]
                : [],
        },
        {
            key: 'manage' as const,
            items: [
                ...(may('content:review')
                    ? [
                          {
                              href: '/admin/tests',
                              text: t('reviewTests'),
                              icon: ClipboardCheckIcon,
                          },
                          {
                              href: '/admin/lessons',
                              text: lessons('title'),
                              icon: EarIcon,
                          },
                      ]
                    : []),
                ...(may('user:manage')
                    ? [
                          {
                              href: '/admin/users',
                              text: t('users'),
                              icon: UsersIcon,
                          },
                      ]
                    : []),
            ],
        },
    ].filter(({ items }) => items.length);
    const items = groups.flatMap((group) => group.items);
    const open = items.find(
        ({ href }) => path === href || path.startsWith(`${href}/`),
    );
    const group = groups.findIndex(({ items }) =>
        items.some((item) => item === open),
    );
    return (
        <Sidebar variant="floating" collapsible="icon" label={t('menu.label')}>
            <SidebarHeader className="p-3 pb-0">
                <Brand />
            </SidebarHeader>
            <SidebarContent className="[scrollbar-width:none]">
                <nav aria-label={t('menu.label')} className="pt-2 pb-5 pl-3">
                    <div className="relative isolate">
                        {open && (
                            <Bridge row={items.indexOf(open)} group={group} />
                        )}
                        {groups.map(({ key, items: own }, index) => (
                            <SidebarGroup key={key} className="p-0">
                                {/* Folded, a line takes the place of the name. The height stays: Bridge counts on it. */}
                                <SidebarGroupLabel
                                    id={`menu-${key}`}
                                    className="text-muted-foreground relative h-9 px-3 text-sm font-bold group-data-[collapsible=icon]:mt-0 group-data-[collapsible=icon]:opacity-100"
                                >
                                    <span className={label}>
                                        {t(`menu.${key}`)}
                                    </span>
                                    {index > 0 && (
                                        <span
                                            aria-hidden
                                            className="bg-sidebar-border absolute left-3 h-0.5 w-6 rounded-full opacity-0 transition-opacity group-data-[collapsible=icon]:opacity-100"
                                        />
                                    )}
                                </SidebarGroupLabel>
                                <SidebarMenu
                                    aria-labelledby={`menu-${key}`}
                                    className="gap-2 pr-3 pb-2"
                                >
                                    {own.map((item) => (
                                        <NavigationItem
                                            key={item.href}
                                            {...item}
                                            selected={item === open}
                                        />
                                    ))}
                                </SidebarMenu>
                            </SidebarGroup>
                        ))}
                    </div>
                </nav>
            </SidebarContent>
            <SidebarFooter className="p-3">
                <AccountMenu />
            </SidebarFooter>
        </Sidebar>
    );
}

function Brand() {
    const t = useTranslations('identity');
    const { state, isMobile, toggleSidebar } = useSidebar();
    if (state === 'collapsed' && !isMobile)
        return (
            <Button
                variant="ghost"
                className="group/brand hover:bg-sidebar-accent relative size-12 p-0"
                aria-label={t('expandSidebar')}
                aria-expanded={false}
                onClick={toggleSidebar}
            >
                <Image
                    src="/bandup-symbol-color.svg"
                    width={36}
                    height={36}
                    alt=""
                    className="transition-opacity group-hover/brand:opacity-0 group-focus-visible/brand:opacity-0"
                />
                <PanelLeftOpen className="absolute size-5 opacity-0 transition-opacity group-hover/brand:opacity-100 group-focus-visible/brand:opacity-100" />
            </Button>
        );
    return (
        <div className="flex h-12 items-center justify-between overflow-hidden pl-2">
            <Logo />
            {!isMobile && (
                <Button
                    variant="ghost"
                    size="icon"
                    className="hover:bg-sidebar-accent"
                    aria-label={t('collapseSidebar')}
                    aria-expanded
                    onClick={toggleSidebar}
                >
                    <PanelLeftClose className="size-5" />
                </Button>
            )}
        </div>
    );
}

function NavigationItem({
    href,
    text,
    icon: Icon,
    selected,
}: {
    href: string;
    text: string;
    icon: typeof UserIcon;
    selected: boolean;
}) {
    const { setOpenMobile } = useSidebar();
    const icon = useRef<UserIconHandle>(null);
    const play = () => icon.current?.startAnimation();
    const rest = () => icon.current?.stopAnimation();
    return (
        <SidebarMenuItem>
            <SidebarMenuButton
                asChild
                isActive={selected}
                tooltip={text}
                className="hover:bg-sidebar-accent data-[active=true]:text-sidebar-primary-foreground h-12 gap-3 rounded-full text-[0.9375rem] font-bold transition-[background-color,color,scale] duration-150 group-data-[collapsible=icon]:size-12! active:scale-[0.98] data-[active=true]:bg-transparent data-[active=true]:font-extrabold motion-reduce:active:scale-100"
            >
                <Link
                    href={href}
                    aria-current={selected ? 'page' : undefined}
                    onClick={() => setOpenMobile(false)}
                    onMouseEnter={play}
                    onMouseLeave={rest}
                    onFocus={play}
                    onBlur={rest}
                >
                    <span
                        className={cn(
                            'grid size-8 shrink-0 place-items-center rounded-full transition-colors duration-250',
                            selected && 'bg-primary text-primary-foreground',
                        )}
                    >
                        <Icon ref={icon} size={20} aria-hidden />
                    </span>
                    <span className={label}>{text}</span>
                </Link>
            </SidebarMenuButton>
        </SidebarMenuItem>
    );
}

/**
 * Joins the current item to the page: the page colour runs through the sidebar's edge, and the two
 * curves above and below round the corners where they meet. It slides when the page changes.
 * The curves are the solid shadows of two rounded boxes, which also cover the seams between pixels.
 * In rem like the rows, so it still fits when the browser's font size is not 16px.
 * shortcut: counts rows of 3rem with 0.5rem below and group names of 2.25rem, measure the item once those differ.
 */
const Bridge = ({ row, group }: { row: number; group: number }) => (
    <motion.span
        aria-hidden
        initial={false}
        animate={{ y: `${row * 3.5 + (group + 1) * 2.25}rem` }}
        transition={{ type: 'spring', stiffness: 460, damping: 38, mass: 0.85 }}
        className="bg-background pointer-events-none absolute inset-x-0 top-0 -z-10 h-12 rounded-l-full shadow-[0.25rem_0_var(--background)] before:absolute before:right-0 before:bottom-full before:size-5 before:rounded-br-full before:shadow-[0.25rem_0.25rem_0_0.1875rem_var(--background)] after:absolute after:top-full after:right-0 after:size-5 after:rounded-tr-full after:shadow-[0.25rem_-0.25rem_0_0.1875rem_var(--background)]"
    />
);

const accountPages = [
    { href: '/account', text: 'profile', icon: UserRound },
    { href: '/account/settings', text: 'settings', icon: Settings },
] as const;

function AccountMenu() {
    const t = useTranslations('identity');
    const { profile } = useAccount();
    const { state, isMobile, setOpenMobile } = useSidebar();
    const path = usePathname();
    const signOut = useSignOut();
    const language = useChangeLocale(true);
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <SidebarMenuButton
                    size="lg"
                    isActive={path.startsWith('/account')}
                    aria-label={`${profile.displayName}. ${t('accountMenu')}`}
                    className="hover:bg-sidebar-accent data-[state=open]:bg-sidebar-accent h-14 gap-3 rounded-full p-1 pr-4 group-data-[collapsible=icon]:size-12! group-data-[collapsible=icon]:p-1!"
                >
                    <UserAvatar size={40} className="size-10! shrink-0" />
                    <span className={cn(label, 'text-[0.9375rem] font-bold')}>
                        {profile.displayName}
                    </span>
                    <ChevronsUpDown className="text-muted-foreground group-data-[collapsible=icon]:hidden" />
                </SidebarMenuButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent
                side={state === 'collapsed' && !isMobile ? 'right' : 'top'}
                align="start"
                sideOffset={12}
                className="min-w-52"
            >
                <DropdownMenuLabel className="max-w-64 truncate">
                    {profile.displayName}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {accountPages.map(({ href, text, icon: Icon }) => (
                    <DropdownMenuItem key={href} asChild>
                        <Link
                            href={href}
                            aria-current={
                                path === href ||
                                (text === 'settings' && isSettings(path))
                                    ? 'page'
                                    : undefined
                            }
                            className="aria-[current=page]:text-brand-text"
                            onClick={() => setOpenMobile(false)}
                        >
                            <Icon />
                            {t(text)}
                        </Link>
                    </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <OtherLocaleItem {...language} />
                <DropdownMenuItem onSelect={() => void signOut()}>
                    <LogOut />
                    {t('signOut')}
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
