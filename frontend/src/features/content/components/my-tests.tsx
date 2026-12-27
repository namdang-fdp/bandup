'use client';

import { Copy, Ellipsis, Eye, Plus, Trash2, Undo2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { FormError } from '@/components/form-error';
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { MorphButton } from '@/components/ui/morph-button';
import { Workspace } from '@/components/workspace';
import { useOpen } from '@/lib/control/use-pulse';
import { useAccount } from '@/lib/auth/use-account';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { deleteTest, reviseTest, type ManagedTest } from '../api/tests';
import { useTestAction, useTests } from '../hooks/use-tests';
import { useToast } from '../hooks/use-toast';
import { GenerateTestDialog, GenerationStatus } from './generate-test-dialog';
import { ImportTestDialog } from './import-test-dialog';
import { AiImportStatus } from './read-for-me';
import { isReturned } from './test-labels';
import { pageSize, TestList } from './test-list';
import { WithdrawDialog } from './withdraw-dialog';

export function MyTests() {
    const t = useTranslations('content');
    const router = useRouter();
    const toast = useToast();
    const message = useErrorMessage();
    const [doomed, doom] = useState<ManagedTest | null>(null);
    const [withdrawn, withdraw] = useState<ManagedTest | null>(null);
    const revise = useTestAction((id: string) => reviseTest('my', id));
    const remove = useTestAction(deleteTest);
    // Shares its request with the list while no filter is set.
    const all = useTests('my', { page: 0, size: pageSize });
    const reviewer =
        useAccount().session.permissions.includes('content:review');
    const generates = useOpen('TEST_GENERATION') && reviewer;
    const start = (
        <>
            {generates && <GenerateTestDialog />}
            <ImportTestDialog />
            <Button asChild>
                <Link href="/my/tests/new">
                    <Plus />
                    {t('mine.new')}
                </Link>
            </Button>
        </>
    );
    return (
        <Workspace
            title={t('mine.title')}
            actions={all.data?.meta.total !== 0 && start}
        >
            <AiImportStatus />
            {reviewer && <GenerationStatus />}
            <TestList
                scope="my"
                statuses={['DRAFT', 'IN_REVIEW', 'PUBLISHED', 'ARCHIVED']}
                renderActions={(test) => (
                    <>
                        {test.status === 'DRAFT' && (
                            <Button variant="secondary" size="sm" asChild>
                                <Link href={`/my/tests/${test.id}`}>
                                    {t(
                                        isReturned(test)
                                            ? 'mine.fix'
                                            : 'mine.continue',
                                    )}
                                </Link>
                            </Button>
                        )}
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    aria-label={t('actionsFor', {
                                        title: test.title,
                                    })}
                                >
                                    <Ellipsis />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                {test.status === 'DRAFT' ? (
                                    <DropdownMenuItem
                                        variant="destructive"
                                        onSelect={() => {
                                            remove.reset();
                                            doom(test);
                                        }}
                                    >
                                        <Trash2 />
                                        {t('mine.delete')}
                                    </DropdownMenuItem>
                                ) : (
                                    <DropdownMenuItem asChild>
                                        <Link href={`/my/tests/${test.id}`}>
                                            <Eye />
                                            {t('mine.view')}
                                        </Link>
                                    </DropdownMenuItem>
                                )}
                                {test.status === 'IN_REVIEW' && (
                                    <DropdownMenuItem
                                        onSelect={() => withdraw(test)}
                                    >
                                        <Undo2 />
                                        {t('mine.withdraw')}
                                    </DropdownMenuItem>
                                )}
                                {test.status === 'PUBLISHED' && (
                                    <DropdownMenuItem
                                        disabled={revise.isPending}
                                        onSelect={() =>
                                            revise.mutate(test.id, {
                                                onSuccess: ({ id }) =>
                                                    router.push(
                                                        `/my/tests/${id}`,
                                                    ),
                                                onError: toast.error,
                                            })
                                        }
                                    >
                                        <Copy />
                                        {t('revise')}
                                    </DropdownMenuItem>
                                )}
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </>
                )}
                empty={
                    <Card className="enter items-center gap-4 px-6 py-14 text-center">
                        <Image
                            src="/bu-writing.svg"
                            width={150}
                            height={150}
                            alt=""
                        />
                        <h2 className="text-2xl">{t('mine.emptyTitle')}</h2>
                        <p className="text-muted-foreground max-w-[52ch] text-pretty">
                            {t('mine.emptyText')}
                        </p>
                        <div className="mt-2 flex flex-wrap justify-center gap-3">
                            {start}
                        </div>
                    </Card>
                }
            />
            <WithdrawDialog test={withdrawn} onClose={() => withdraw(null)} />
            <AlertDialog
                open={!!doomed}
                onOpenChange={(open) =>
                    !open && !remove.isPending && doom(null)
                }
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            {t('mine.deleteTitle')}
                        </AlertDialogTitle>
                        <AlertDialogDescription className="break-words">
                            {t('mine.deleteText', {
                                title: doomed?.title ?? '',
                            })}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <FormError>
                        {remove.error && message(remove.error)}
                    </FormError>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={remove.isPending}>
                            {t('cancel')}
                        </AlertDialogCancel>
                        <MorphButton
                            variant="destructive"
                            phase={remove.isPending ? 'busy' : 'idle'}
                            busyLabel={t('mine.deleting')}
                            onClick={() =>
                                remove.mutate(doomed!.id, {
                                    onSuccess: () => {
                                        toast.success('deleted');
                                        doom(null);
                                    },
                                })
                            }
                        >
                            {t('mine.delete')}
                        </MorphButton>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </Workspace>
    );
}
