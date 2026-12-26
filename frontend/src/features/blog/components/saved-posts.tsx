'use client';

import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { Pager, useListFilters } from '@/components/list-filters';
import { ListState } from '@/components/list-state';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Workspace } from '@/components/workspace';
import { useSavedPosts } from '../hooks/use-feedback';
import { PostCard } from './post-card';

const size = 12;

/** Articles the reader kept for later. */
export function SavedPosts() {
    const t = useTranslations('blog');
    const filters = useListFilters();
    const list = useSavedPosts(filters.page, size);
    return (
        <Workspace
            wide
            title={t('saved.title')}
            back={{ href: '/blog', text: t('title') }}
        >
            <ListState query={list}>
                {({ data, meta }) =>
                    data.length ? (
                        <>
                            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                                {data.map((post) => (
                                    <li key={post.id} className="grid min-w-0">
                                        <PostCard post={post} />
                                    </li>
                                ))}
                            </ul>
                            <Pager
                                filters={filters}
                                total={meta.total}
                                size={size}
                            />
                        </>
                    ) : (
                        <Card className="enter items-center gap-4 px-6 py-14 text-center">
                            <Image
                                src="/bu-hello.svg"
                                width={150}
                                height={150}
                                alt=""
                            />
                            <h2 className="text-2xl">{t('saved.empty')}</h2>
                            <p className="text-muted-foreground max-w-[52ch] text-pretty">
                                {t('saved.emptyText')}
                            </p>
                            <Button asChild>
                                <Link href="/blog">{t('saved.open')}</Link>
                            </Button>
                        </Card>
                    )
                }
            </ListState>
        </Workspace>
    );
}
