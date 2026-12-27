'use client';

import { useTranslations } from 'next-intl';
import { Pager, useListFilters } from '@/components/list-filters';
import { ListState } from '@/components/list-state';
import { Card } from '@/components/ui/card';
import { Workspace } from '@/components/workspace';
import { useHistory } from '../hooks/use-admin-data';
import { Actions } from './actions';
import { Nothing } from './panel';

const size = 30;

/** Who changed what, the latest first. Nobody can edit it. */
export function HistoryPage() {
    const t = useTranslations('admin.history');
    const filters = useListFilters();
    const history = useHistory({ page: filters.page, size });
    return (
        <Workspace title={t('title')} description={t('text')}>
            <ListState query={history}>
                {({ data, meta }) => (
                    <>
                        <Card
                            className="enter px-5 md:px-6"
                            aria-busy={history.isPlaceholderData}
                        >
                            {data.length ? (
                                <Actions actions={data} />
                            ) : (
                                <Nothing>{t('none')}</Nothing>
                            )}
                        </Card>
                        <Pager
                            filters={filters}
                            total={meta.total}
                            size={size}
                        />
                    </>
                )}
            </ListState>
        </Workspace>
    );
}
