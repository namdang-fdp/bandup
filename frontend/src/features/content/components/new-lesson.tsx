'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { FormError } from '@/components/form-error';
import { Card } from '@/components/ui/card';
import { Form } from '@/components/ui/form';
import { MorphButton } from '@/components/ui/morph-button';
import { Workspace } from '@/components/workspace';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { createLesson } from '../api/lessons';
import { useLessonAction } from '../hooks/use-lessons';
import { lessonSchema, type LessonForm } from '../schemas/lesson';
import { LessonFields } from './lesson-fields';
import { LessonFile, type SentFile } from './lesson-file';

/** The files and the details. The transcript comes on the page of the lesson. */
export function NewLesson() {
    const t = useTranslations('content.lessons');
    const router = useRouter();
    const message = useErrorMessage();
    const create = useLessonAction(createLesson);
    const [media, setMedia] = useState<SentFile>();
    const [poster, setPoster] = useState<SentFile>();
    const [sending, setSending] = useState(false);
    const [sendingPoster, setSendingPoster] = useState(false);
    const video = !media || media.type.startsWith('video/');
    const form = useForm<LessonForm>({
        resolver: zodResolver(lessonSchema),
        defaultValues: {
            title: '',
            topic: 'IDIOM',
            level: 'B1',
            sourceName: '',
            sourceUrl: '',
            burnedInCaptions: false,
            transcript: '',
        },
    });

    function submit(details: LessonForm) {
        // Stays busy after success, until the page of the lesson opens.
        if (!media || create.isPending || create.isSuccess) return;
        create.mutate(
            {
                ...details,
                burnedInCaptions: video && details.burnedInCaptions,
                mediaKind: video ? 'VIDEO' : 'AUDIO',
                mediaUploadKey: media.key,
                posterUploadKey: poster?.key ?? null,
            },
            {
                onSuccess: ({ id }) => router.replace(`/admin/lessons/${id}`),
            },
        );
    }

    return (
        <Workspace
            title={t('new')}
            back={{ href: '/admin/lessons', text: t('title') }}
        >
            <Form {...form}>
                <form
                    noValidate
                    className="grid w-full max-w-3xl gap-6"
                    onSubmit={form.handleSubmit(submit)}
                >
                    <Card className="gap-6 px-5 md:px-6">
                        <div className="grid gap-6 md:grid-cols-2">
                            <LessonFile
                                slot="media"
                                file={media}
                                onFile={setMedia}
                                onBusy={setSending}
                            />
                            <LessonFile
                                slot="poster"
                                file={poster}
                                onFile={setPoster}
                                onBusy={setSendingPoster}
                            />
                        </div>
                        <LessonFields video={video} />
                    </Card>
                    <FormError>
                        {create.error && message(create.error)}
                    </FormError>
                    <div className="flex flex-wrap items-center justify-end gap-4">
                        {!media && (
                            <p className="text-muted-foreground text-sm font-semibold">
                                {t('needsMedia')}
                            </p>
                        )}
                        <MorphButton
                            type="submit"
                            disabled={!media || sending || sendingPoster}
                            phase={
                                create.isPending || create.isSuccess
                                    ? 'busy'
                                    : 'idle'
                            }
                            busyLabel={t('creating')}
                        >
                            {t('create')}
                        </MorphButton>
                    </div>
                </form>
            </Form>
        </Workspace>
    );
}
