'use client';

import { useState } from 'react';
import { ChevronRight, ChevronLeft } from 'lucide-react';
import { useAccount } from './session';
import { Modal } from './controls';
import { Workspace } from './workspace';

import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';
import { useAction } from './session';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
type Role = 'USER' | 'ADMIN' | 'CONTENT_REVIEWER';
type Member = components['schemas']['UserResponse'];
const pageSize = 20;
export function AdminUsers() {
    const { t, session, locale } = useAccount();
    const [page, setPage] = useState(0);
    const { run, pending, feedback, reset } = useAction();
    const message = useErrorMessage();
    const allowed = session.permissions.includes('user:manage');
    const list = useQuery({
        queryKey: ['users', session.id, page],
        enabled: allowed,
        queryFn: async () =>
            (
                await apiClient.get<{
                    data: Member[];
                    meta: { total: number };
                }>('/admin/users', { params: { page, size: pageSize } })
            ).data,
    });
    const users = list.data?.data ?? [];
    const total = list.data?.meta.total ?? 0;
    const [selected, select] = useState<Member | null>(null);
    const [role, pick] = useState<Role>('CONTENT_REVIEWER');
    const labels: Record<Role, string> = {
        USER: t('learner'),
        CONTENT_REVIEWER: t('reviewer'),
        ADMIN: t('admin'),
    };
    const revoke = selected?.roles.includes(role);
    const verb = revoke ? t('revokeRole') : t('grantRole');
    if (!allowed || list.error)
        return (
            <p role="alert">{list.error ? message(list.error) : t('denied')}</p>
        );
    return (
        <Workspace title={t('usersAndRoles')}>
            <section className="panel">
                <div className="member headings">
                    {[
                        t('user'),
                        t('status'),
                        t('roles'),
                        t('created'),
                        t('actions'),
                    ].map((text) => (
                        <strong key={text}>{text}</strong>
                    ))}
                </div>
                {list.isPending ? (
                    <p>{t('waiting')}</p>
                ) : (
                    !total && <p>{t('noUsersYet')}</p>
                )}
                {users.map((user) => (
                    <div className="member" key={user.id}>
                        <strong className="inline">
                            <span className="avatar">
                                {user.displayName[0]}
                            </span>
                            {user.displayName}
                        </strong>
                        <span>
                            {user.status === 'ACTIVE'
                                ? t('active')
                                : user.status === 'DELETED'
                                  ? t('deleted')
                                  : t('suspended')}
                        </span>
                        <div className="inline">
                            {user.roles.length
                                ? user.roles.map((code) => (
                                      <span className="badge" key={code}>
                                          {labels[code as Role] ?? code}
                                      </span>
                                  ))
                                : '—'}
                        </div>
                        <time dateTime={user.createdAt}>
                            {new Date(user.createdAt).toLocaleDateString(
                                locale,
                            )}
                        </time>
                        {user.id === session.id ? (
                            <small>{t('you')}</small>
                        ) : (
                            <button
                                className="text-action"
                                onClick={() => {
                                    pick('CONTENT_REVIEWER');
                                    select(user);
                                }}
                            >
                                {t('edit')}
                            </button>
                        )}
                    </div>
                ))}
                <div className="actions">
                    <button
                        className="outline-action"
                        disabled={!page}
                        aria-label={t('previousPage')}
                        onClick={() => setPage(page - 1)}
                    >
                        <ChevronLeft />
                    </button>
                    <span aria-live="polite">
                        {page + 1} / {Math.max(1, Math.ceil(total / pageSize))}
                    </span>
                    <button
                        className="outline-action"
                        disabled={(page + 1) * pageSize >= total}
                        aria-label={t('nextPage')}
                        onClick={() => setPage(page + 1)}
                    >
                        <ChevronRight />
                    </button>
                </div>
            </section>
            {selected && (
                <Modal
                    title={t('editRoles') + ' · ' + selected.displayName}
                    description={t('changeOneRoleAtATime')}
                    close={() => {
                        if (!pending) {
                            select(null);
                            reset();
                        }
                    }}
                >
                    <label>
                        {t('role')}
                        <select
                            className="field"
                            value={role}
                            onChange={(e) => pick(e.target.value as Role)}
                        >
                            {Object.entries(labels).map(([code, label]) => (
                                <option key={code} value={code}>
                                    {label}
                                </option>
                            ))}
                        </select>
                    </label>
                    {feedback}
                    <button
                        disabled={pending}
                        className="primary"
                        onClick={() =>
                            run(async () => {
                                await apiClient.request({
                                    url:
                                        '/admin/users/' +
                                        encodeURIComponent(selected.id) +
                                        '/roles/' +
                                        role,
                                    method: revoke ? 'DELETE' : 'PUT',
                                });
                                select(null);
                                await list.refetch();
                            })
                        }
                    >
                        {verb} · {labels[role]}
                    </button>
                </Modal>
            )}
        </Workspace>
    );
}
