import { useTranslations } from 'next-intl';
import Link from 'next/link';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import type { Failure } from '../api/admin';
import { useFormats } from '../utils/format';

/** Unexpected errors: where they came from in our code, and the code to look for in the logs. */
export function Failures({ failures }: { failures: Failure[] }) {
    const t = useTranslations('admin.failure');
    const { time } = useFormats();
    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>{t('when')}</TableHead>
                    <TableHead>{t('what')}</TableHead>
                    <TableHead>{t('req')}</TableHead>
                    <TableHead>{t('who')}</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {failures.map((one) => (
                    <TableRow key={one.id} className="align-top">
                        <TableCell className="whitespace-nowrap tabular-nums">
                            {time(one.failedAt)}
                        </TableCell>
                        <TableCell className="whitespace-normal">
                            <span className="block font-bold">{one.kind}</span>
                            <span className="block font-mono text-sm">
                                {one.method} {one.route}
                            </span>
                            <span className="text-muted-foreground block font-mono text-xs break-all whitespace-pre-line">
                                {one.place}
                            </span>
                        </TableCell>
                        <TableCell className="font-mono text-sm select-all">
                            {one.requestId}
                        </TableCell>
                        <TableCell>
                            {one.userId ? (
                                <Link
                                    href={`/admin/users/${one.userId}`}
                                    className="text-brand-text font-bold underline-offset-4 hover:underline"
                                >
                                    {t('open')}
                                </Link>
                            ) : (
                                t('guest')
                            )}
                        </TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    );
}
