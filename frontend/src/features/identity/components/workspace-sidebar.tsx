'use client';

import {
    ChevronDown,
    ChevronsUpDown,
    CreditCard,
    LogOut,
    PanelLeftClose,
    PanelLeftOpen,
    Receipt,
    Server,
    Settings,
    Siren,
    ToggleRight,
    UserRound,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, type ReactNode } from 'react';
import { Logo } from '@/components/logo';
import { leastLeft, PlanMeters, PlanRing } from '@/components/plan-meters';
import { ArmchairIcon } from '@/components/ui/armchair';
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
import { BoxesIcon } from '@/components/ui/boxes';
import { BrainIcon } from '@/components/ui/brain';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { ClipboardCheckIcon } from '@/components/ui/clipboard-check';
import { EarIcon } from '@/components/ui/ear';
import { HandCoinsIcon } from '@/components/ui/hand-coins';
import { HistoryIcon } from '@/components/ui/history';
import { HomeIcon } from '@/components/ui/home';
import { TrophyIcon } from '@/components/ui/trophy';
import { LanguagesIcon } from '@/components/ui/languages';
import { LayersIcon } from '@/components/ui/layers';
import { lively } from '@/components/ui/lively';
import { MicIcon } from '@/components/ui/mic';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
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
import { useWorkspacePreferences } from '@/lib/stores/workspace-preferences';
import { cn } from '@/lib/utils';
import { isAdmin, useAccount } from '@/lib/auth/use-account';
import { useOpen } from '@/lib/control/use-pulse';
import { shownFeatures } from '@/lib/billing/features';
import { useMyPlan } from '@/lib/billing/use-my-plan';
import { useRoomFeatures } from '@/lib/rooms/use-room-features';
import { useChangeLocale } from '../hooks/use-change-locale';
import { useSignOut } from '../hooks/use-sign-out';
import { OtherLocaleItem } from './locale-switcher';
import { isSettings } from './settings-tabs';
import { UserAvatar } from './user-avatar';

const ReceiptIcon = lively(Receipt);
const ServerIcon = lively(Server);
const SirenIcon = lively(Siren);
const ToggleIcon = lively(ToggleRight);

/** Fades with the width instead of wrapping while the sidebar folds. */
const label =
    'min-w-0 flex-1 truncate text-left transition-opacity duration-200 group-data-[collapsible=icon]:opacity-0 motion-reduce:transition-none';

export function WorkspaceSidebar({ bell }: { bell?: ReactNode }) {
    const t = useTranslations('identity');
    const home = useTranslations('home');
    const league = useTranslations('league');
    const ideas = useTranslations('ideas');
    const library = useTranslations('practice.library');
    const speaking = useTranslations('speaking');
    const mockExam = useTranslations('mockExam');
    const lessons = useTranslations('content.lessons');
    const packages = useTranslations('intake.review');
    const sent = useTranslations('intake.mine');
    const billing = useTranslations('adminBilling');
    const blog = useTranslations('blog');
    const room = useTranslations('room');
    const { rooms } = useRoomFeatures();
    const placement = useTranslations('placement');
    const talks = useOpen('SPEAKING_ROOM');
    const sitsExams = useOpen('MOCK_EXAM');
    const admin = useTranslations('admin.menu');
    const { session } = useAccount();
    const path = usePathname();
    const may = (permission: string) =>
        session.permissions.includes(permission);
    const manages = isAdmin(session);
    // What waits for a decision, of which a reviewer has some and an administrator all.
    const reviewing = [
        ...(may('content:review')
            ? [
                  {
                      href: '/admin/tests',
                      text: t('reviewTests'),
                      icon: ClipboardCheckIcon,
                  },
                  {
                      href: '/admin/decks',
                      text: t('reviewDecks'),
                      icon: LayersIcon,
                  },
                  {
                      href: '/admin/intake',
                      text: packages('title'),
                      icon: BoxesIcon,
                  },
                  {
                      href: '/admin/lessons',
                      text: lessons('title'),
                      icon: EarIcon,
                  },
              ]
            : []),
        ...(may('blog:review')
            ? [
                  {
                      href: '/admin/blog',
                      text: t('reviewBlog'),
                      icon: ClipboardCheckIcon,
                  },
              ]
            : []),
    ];
    const writing = may('content:write')
        ? [
              {
                  href: '/my/tests',
                  text: t('myTests'),
                  icon: SquarePenIcon,
              },
              {
                  href: '/my/packages',
                  text: sent('title'),
                  icon: BoxesIcon,
              },
          ]
        : [];
    const learnerGroups = [
        {
            key: null,
            items: [{ href: '/home', text: home('title'), icon: HomeIcon }],
        },
        {
            key: 'exam' as const,
            items: [
                { href: '/practice', text: t('practice'), icon: BookTextIcon },
                ...(sitsExams
                    ? [
                          {
                              href: '/mock-exams',
                              text: mockExam('title'),
                              icon: ClipboardCheckIcon,
                          },
                      ]
                    : []),
                { href: '/listening', text: library('title'), icon: EarIcon },
                ...(talks
                    ? [
                          {
                              href: '/speaking',
                              text: speaking('title'),
                              icon: MicIcon,
                          },
                      ]
                    : []),
                { href: '/attempts', text: t('history'), icon: HistoryIcon },
                {
                    href: '/progress',
                    text: t('progress'),
                    icon: TrendingUpIcon,
                },
            ],
        },
        {
            key: 'words' as const,
            items: [
                { href: '/review', text: t('review'), icon: BrainIcon },
                { href: '/decks', text: t('decks'), icon: LayersIcon },
                { href: '/ideas', text: ideas('title'), icon: LanguagesIcon },
            ],
        },
        {
            key: 'together' as const,
            items: [
                {
                    href: '/achievements',
                    text: t('achievements'),
                    icon: SparklesIcon,
                },
                { href: '/league', text: league('title'), icon: TrophyIcon },
                { href: '/friends', text: t('friends'), icon: UsersRoundIcon },
                ...(rooms
                    ? [
                          {
                              href: '/rooms',
                              text: room('list.title'),
                              icon: ArmchairIcon,
                          },
                      ]
                    : []),
            ],
        },
        {
            key: 'blog' as const,
            items: [
                { href: '/blog', text: blog('read'), icon: BookTextIcon },
                ...(may('blog:write')
                    ? [
                          {
                              href: '/my/posts',
                              text: t('myPosts'),
                              icon: SquarePenIcon,
                          },
                      ]
                    : []),
            ],
        },
        {
            key: 'write' as const,
            items: writing,
        },
        {
            key: 'manage' as const,
            items: reviewing,
        },
    ];
    const adminGroups = [
        {
            key: null,
            items: [
                { href: '/admin', text: admin('overview'), icon: HomeIcon },
            ],
        },
        {
            key: 'people' as const,
            items: may('user:manage')
                ? [
                      {
                          href: '/admin/users',
                          text: t('users'),
                          icon: UsersIcon,
                      },
                      {
                          href: '/admin/traffic',
                          text: admin('traffic'),
                          icon: TrendingUpIcon,
                      },
                  ]
                : [],
        },
        {
            key: 'money' as const,
            items: may('billing:manage')
                ? [
                      {
                          href: '/admin/money',
                          text: admin('money'),
                          icon: HandCoinsIcon,
                      },
                      {
                          href: '/admin/orders',
                          text: billing('orders'),
                          icon: ReceiptIcon,
                      },
                  ]
                : [],
        },
        {
            key: 'site' as const,
            items: may('user:manage')
                ? [
                      {
                          href: '/admin/features',
                          text: admin('features'),
                          icon: ToggleIcon,
                      },
                      {
                          href: '/admin/alerts',
                          text: admin('alerts'),
                          icon: SirenIcon,
                      },
                      {
                          href: '/admin/system',
                          text: admin('system'),
                          icon: ServerIcon,
                      },
                      {
                          href: '/admin/history',
                          text: admin('history'),
                          icon: HistoryIcon,
                      },
                  ]
                : [],
        },
        {
            key: 'content' as const,
            // Nothing while they have to sign in again.
            items: session.permissions.length
                ? [
                      ...reviewing,
                      {
                          href: '/speaking/examiners',
                          text: speaking('examiners.title'),
                          icon: MicIcon,
                      },
                      {
                          href: '/placement',
                          text: placement('title'),
                          icon: BookTextIcon,
                      },
                      ...(rooms && may('room:moderate')
                          ? [
                                {
                                    href: '/admin/rooms',
                                    text: room('admin.title'),
                                    icon: ArmchairIcon,
                                },
                            ]
                          : []),
                  ]
                : [],
        },
        {
            key: 'write' as const,
            items: [
                ...writing,
                ...(may('blog:write')
                    ? [
                          {
                              href: '/my/posts',
                              text: t('myPosts'),
                              icon: SquarePenIcon,
                          },
                      ]
                    : []),
            ],
        },
    ];
    const groups = (manages ? adminGroups : learnerGroups).filter(
        ({ items }) => items.length,
    );
    const open = groups
        .flatMap(({ items }) => items)
        .find(
            ({ href }) =>
                path === href ||
                // The overview is the start of every other address here.
                (href !== '/admin' && path.startsWith(`${href}/`)),
        );
    const nav = useRef<HTMLElement>(null);
    // Some items come later, once it is known what is switched on, and move the others.
    const count = groups.flatMap(({ items }) => items).length;
    useEffect(() => {
        nav.current
            ?.querySelector('[aria-current=page]')
            ?.scrollIntoView({ block: 'nearest' });
    }, [open?.href, count]);
    return (
        <Sidebar variant="floating" collapsible="icon" label={t('menu.label')}>
            <SidebarHeader className="p-3 pb-0">
                <Brand />
            </SidebarHeader>
            {/* What goes on above or below fades out, and the padding inside is as deep as the fade. */}
            <SidebarContent className="[scrollbar-width:none] mask-[linear-gradient(transparent,black_1.25rem,black_calc(100%-1.25rem),transparent)]">
                <nav
                    ref={nav}
                    aria-label={t('menu.label')}
                    className="relative isolate pt-5 pb-5 pl-3 md:pt-4"
                >
                    {groups.map(({ key, items }) => {
                        const list = (
                            <SidebarMenu
                                aria-labelledby={
                                    key ? `menu-${key}` : undefined
                                }
                                className="gap-1 pr-3 pb-1 md:gap-0.5"
                            >
                                {items.map((item) => (
                                    <NavigationItem
                                        key={item.href}
                                        {...item}
                                        selected={item === open}
                                    />
                                ))}
                            </SidebarMenu>
                        );
                        return key ? (
                            <Group
                                key={key}
                                name={key}
                                current={items.some((item) => item === open)}
                            >
                                {list}
                            </Group>
                        ) : (
                            <SidebarGroup key="home" className="p-0">
                                {list}
                            </SidebarGroup>
                        );
                    })}
                </nav>
            </SidebarContent>
            <SidebarFooter className="flex-row items-center gap-1 p-3 pt-2 group-data-[collapsible=icon]:flex-col-reverse">
                <div className="min-w-0 flex-1">
                    <AccountMenu />
                </div>
                {bell}
            </SidebarFooter>
        </Sidebar>
    );
}

/** Links under a name that folds them away. The narrow sidebar has no names, so it shows all. */
function Group({
    name,
    current,
    children,
}: {
    name:
        | 'exam'
        | 'words'
        | 'together'
        | 'blog'
        | 'write'
        | 'manage'
        | 'people'
        | 'money'
        | 'site'
        | 'content';
    current: boolean;
    children: ReactNode;
}) {
    const t = useTranslations('identity.menu');
    const { state, isMobile } = useSidebar();
    const { closedGroups, toggleGroup } = useWorkspacePreferences();
    const narrow = state === 'collapsed' && !isMobile;
    const open = narrow || !closedGroups.includes(name);
    return (
        <Collapsible
            open={open}
            onOpenChange={() => toggleGroup(name)}
            className="group/menu"
        >
            <CollapsibleTrigger
                id={`menu-${name}`}
                disabled={narrow}
                className={cn(
                    'focus-visible:ring-ring/50 enabled:hover:bg-sidebar-accent relative flex h-10 w-[calc(100%-0.75rem)] items-center gap-2 rounded-full px-3 text-sm font-bold outline-none group-data-[collapsible=icon]:h-5 focus-visible:ring-[3px] md:h-8',
                    // Otherwise nothing would tell where the learner is.
                    current && !open
                        ? 'text-sidebar-primary-foreground'
                        : 'text-muted-foreground',
                )}
            >
                <span className={label}>{t(name)}</span>
                <ChevronDown
                    aria-hidden
                    className="size-4 shrink-0 transition-[rotate,opacity] duration-200 group-data-[collapsible=icon]:opacity-0 group-data-[state=closed]/menu:-rotate-90 motion-reduce:transition-none"
                />
                <span
                    aria-hidden
                    className="bg-sidebar-border absolute left-3 h-0.5 w-6 rounded-full opacity-0 transition-opacity group-data-[collapsible=icon]:opacity-100"
                />
            </CollapsibleTrigger>
            <CollapsibleContent className="menu-fold">
                {children}
            </CollapsibleContent>
        </Collapsible>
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
            {selected && <Bridge />}
            <SidebarMenuButton
                asChild
                isActive={selected}
                tooltip={text}
                className="hover:bg-sidebar-accent data-[active=true]:text-sidebar-primary-foreground h-12 scroll-my-6 gap-3 rounded-full py-1 text-[0.9375rem] font-bold transition-[background-color,color,scale] duration-150 group-data-[collapsible=icon]:h-10! group-data-[collapsible=icon]:w-12! group-data-[collapsible=icon]:py-1! active:scale-[0.98] data-[active=true]:bg-transparent data-[active=true]:font-extrabold motion-reduce:active:scale-100 md:h-10"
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
 */
const Bridge = () => (
    <motion.span
        aria-hidden
        layoutId="sidebar-bridge"
        layout="position"
        transition={{ type: 'spring', stiffness: 460, damping: 38, mass: 0.85 }}
        className="bg-background pointer-events-none absolute inset-y-0 -right-3 left-0 -z-10 rounded-l-full shadow-[0.25rem_0_var(--background)] before:absolute before:right-0 before:bottom-full before:size-5 before:rounded-br-full before:shadow-[0.25rem_0.25rem_0_0.1875rem_var(--background)] after:absolute after:top-full after:right-0 after:size-5 after:rounded-tr-full after:shadow-[0.25rem_-0.25rem_0_0.1875rem_var(--background)]"
    />
);

const accountPages = [
    { href: '/account', text: 'profile', icon: UserRound },
    { href: '/account/settings', text: 'settings', icon: Settings },
    { href: '/account/plan', text: 'plan', icon: CreditCard },
] as const;

function AccountMenu() {
    const t = useTranslations('identity');
    const billing = useTranslations('billing');
    const { profile, session } = useAccount();
    const manages = isAdmin(session);
    // Without an answer the menu is as it was: the plan is only an extra here.
    const { data: plan } = useMyPlan(!manages);
    const share = plan && leastLeft(plan.features);
    const planName =
        plan && (plan.planCode === 'FREE' ? billing('free') : plan.planName);
    const pages = accountPages.filter(
        ({ text }) => !manages || text !== 'plan',
    );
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
                    aria-label={[
                        profile.displayName,
                        t('accountMenu'),
                        planName,
                        ...(plan && share !== undefined
                            ? shownFeatures(plan.features).map(
                                  ({ feature, quota, used }) =>
                                      `${billing(`features.${feature}.name`)} ${billing('leftOf', { left: Math.max(0, quota - used), quota })}`,
                              )
                            : []),
                    ]
                        .filter(Boolean)
                        .join('. ')}
                    className="hover:bg-sidebar-accent data-[state=open]:bg-sidebar-accent h-14 gap-3 rounded-full p-1 pr-4 group-data-[collapsible=icon]:size-12! group-data-[collapsible=icon]:p-1!"
                >
                    <UserAvatar size={40} className="size-10! shrink-0" />
                    <span className={label}>
                        <span className="block truncate text-[0.9375rem] font-bold">
                            {profile.displayName}
                        </span>
                        {planName && (
                            <span className="text-muted-foreground block truncate text-xs font-semibold">
                                {planName}
                            </span>
                        )}
                    </span>
                    {share === undefined ? (
                        <ChevronsUpDown className="text-muted-foreground group-data-[collapsible=icon]:hidden" />
                    ) : (
                        <PlanRing
                            share={share}
                            className="size-6! group-data-[collapsible=icon]:hidden"
                        />
                    )}
                </SidebarMenuButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent
                side={state === 'collapsed' && !isMobile ? 'right' : 'top'}
                align="start"
                sideOffset={12}
                className="min-w-64"
            >
                <DropdownMenuLabel className="max-w-64 truncate">
                    {profile.displayName}
                </DropdownMenuLabel>
                {plan && share !== undefined && (
                    <div className="px-2 pt-1 pb-3 text-sm">
                        <PlanMeters features={plan.features} />
                    </div>
                )}
                <DropdownMenuSeparator />
                {pages.map(({ href, text, icon: Icon }) => (
                    <DropdownMenuItem key={href} asChild>
                        <Link
                            href={href}
                            aria-current={
                                path === href ||
                                (text === 'plan' &&
                                    path.startsWith(`${href}/`)) ||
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
