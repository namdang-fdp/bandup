'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { FormError } from '@/components/form-error';
import { OpenPage } from '@/components/open-page';
import { useReading } from '@/components/reading';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { MorphButton } from '@/components/ui/morph-button';
import { Workspace } from '@/components/workspace';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { archiveQuestion, getManaged, publishQuestion } from '../api/ideas';
import { useDeckAction } from '../hooks/use-decks';
import { useToast } from '../hooks/use-toast';

/** One question for all learners, whatever its status is. */
export function IdeaReview({ id }: { id: string }) {
    const t = useTranslations('ideas');
    const content = useTranslations('content');
    const message = useErrorMessage();
    const toast = useToast();
    const router = useRouter();
    const question = useQuery({
        queryKey: ['vocabulary', 'managed-question', id],
        queryFn: () => getManaged(id),
    });
    const within = useReading(
        question.data?.status === 'IN_REVIEW' ? id : undefined,
    );
    const back = within?.back ?? { href: '/ideas', text: t('title') };
    const publish = useDeckAction(() => publishQuestion(id));
    const archive = useDeckAction(() => archiveQuestion(id));
    const error = publish.error ?? archive.error;
    const busy = publish.isPending || archive.isPending;
    return (
        <OpenPage query={question} back={back}>
            {({ status, topic, kind, promptEn, promptVi }) => (
                <Workspace
                    title={t('review.title')}
                    description={`${t(`topic.${topic}`)} · ${t(`kind.${kind}`)}`}
                    back={back}
                    actions={
                        <Badge
                            variant="outline"
                            className="h-7 px-3 text-[0.8125rem]"
                        >
                            {content(`status.${status}`)}
                        </Badge>
                    }
                >
                    {within?.bar}
                    <Card className="gap-4 px-5 md:px-7">
                        <p
                            lang="en"
                            className="text-xl font-extrabold break-words"
                        >
                            {promptEn}
                        </p>
                        <p lang="vi" className="break-words">
                            {promptVi}
                        </p>
                        <FormError>{error && message(error)}</FormError>
                        <div className="flex flex-wrap gap-3">
                            {status === 'IN_REVIEW' && (
                                <MorphButton
                                    disabled={busy}
                                    phase={publish.isPending ? 'busy' : 'idle'}
                                    busyLabel={t('review.busy')}
                                    onClick={() =>
                                        publish.mutate(undefined, {
                                            onSuccess: () => {
                                                toast.success(
                                                    'questionPublished',
                                                );
                                                if (within)
                                                    router.push(within.onward);
                                            },
                                        })
                                    }
                                >
                                    {t('review.publish')}
                                </MorphButton>
                            )}
                            {status === 'PUBLISHED' && (
                                <MorphButton
                                    variant="outline"
                                    disabled={busy}
                                    phase={archive.isPending ? 'busy' : 'idle'}
                                    busyLabel={t('review.busy')}
                                    onClick={() =>
                                        archive.mutate(undefined, {
                                            onSuccess: () =>
                                                toast.success(
                                                    'questionArchived',
                                                ),
                                        })
                                    }
                                >
                                    {t('review.archive')}
                                </MorphButton>
                            )}
                        </div>
                        {status === 'PUBLISHED' && (
                            <p className="text-muted-foreground text-sm font-semibold">
                                {t('review.archiveHint')}
                            </p>
                        )}
                    </Card>
                </Workspace>
            )}
        </OpenPage>
    );
}
