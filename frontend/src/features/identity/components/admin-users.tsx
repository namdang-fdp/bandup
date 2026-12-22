'use client';

import { useState } from 'react';
import { ChevronRight, ChevronLeft } from 'lucide-react';
import { useIdentity } from './preview';
import { Modal } from './controls';
import { Workspace } from './workspace';

type Role = 'USER' | 'ADMIN' | 'CONTENT_REVIEWER';
type Member = { id: number; name: string; roles: Role[] };
const sample: Member[] = [
    'An',
    'Minh',
    'Lan',
    'Hà',
    'Thi',
    'Bình',
    'Linh',
    'Vy',
].map((name, id) => ({
    id,
    name,
    roles:
        id === 0
            ? ['USER', 'ADMIN']
            : id === 1
              ? ['USER', 'CONTENT_REVIEWER']
              : ['USER'],
}));
const pageSize = 5;

export function AdminUsers() {
    const { t, profile } = useIdentity();
    const [users, setUsers] = useState(sample);
    const [page, setPage] = useState(0);
    const [selected, select] = useState<Member | null>(null);
    const [role, pick] = useState<Role>('CONTENT_REVIEWER');
    const labels: Record<Role, string> = {
        USER: t('Học viên', 'Learner'),
        CONTENT_REVIEWER: t('Người duyệt đề', 'Reviewer'),
        ADMIN: t('Quản trị', 'Admin'),
    };
    const revoke = selected?.roles.includes(role);
    const verb = revoke
        ? t('Gỡ vai trò', 'Revoke role')
        : t('Cấp vai trò', 'Grant role');
    return (
        <Workspace title={t('Người dùng và vai trò', 'Users and roles')}>
            <section className="panel">
                <div className="member headings">
                    {[
                        t('Người dùng', 'User'),
                        t('Trạng thái', 'Status'),
                        t('Vai trò', 'Roles'),
                        t('Ngày tạo', 'Created'),
                        t('Thao tác', 'Actions'),
                    ].map((text) => (
                        <strong key={text}>{text}</strong>
                    ))}
                </div>
                {users
                    .slice(page * pageSize, (page + 1) * pageSize)
                    .map((user) => (
                        <div className="member" key={user.id}>
                            <strong className="inline">
                                <span className="avatar">
                                    {(user.id ? user.name : profile.name)[0]}
                                </span>
                                {user.id ? user.name : profile.name}
                            </strong>
                            <span>{t('Hoạt động', 'Active')}</span>
                            <div className="inline">
                                {user.roles.length
                                    ? user.roles.map((code) => (
                                          <span className="badge" key={code}>
                                              {labels[code]}
                                          </span>
                                      ))
                                    : '—'}
                            </div>
                            <time dateTime="2026-12-19">19/12/2026</time>
                            {user.id === 0 ? (
                                <small>{t('Bạn', 'You')}</small>
                            ) : (
                                <button
                                    className="text-action"
                                    onClick={() => {
                                        pick('CONTENT_REVIEWER');
                                        select(user);
                                    }}
                                >
                                    {t('Sửa', 'Edit')}
                                </button>
                            )}
                        </div>
                    ))}
                <div className="actions">
                    <button
                        className="outline-action"
                        disabled={!page}
                        aria-label={t('Trang trước', 'Previous page')}
                        onClick={() => setPage(page - 1)}
                    >
                        <ChevronLeft />
                    </button>
                    <span aria-live="polite">
                        {page + 1} / {Math.ceil(users.length / pageSize)}
                    </span>
                    <button
                        className="outline-action"
                        disabled={(page + 1) * pageSize >= users.length}
                        aria-label={t('Trang sau', 'Next page')}
                        onClick={() => setPage(page + 1)}
                    >
                        <ChevronRight />
                    </button>
                </div>
            </section>
            {selected && (
                <Modal
                    title={
                        t('Sửa vai trò', 'Edit roles') + ' · ' + selected.name
                    }
                    description={t(
                        'Thay đổi từng vai trò cho tài khoản này.',
                        'Change one role at a time for this account.',
                    )}
                    close={() => select(null)}
                >
                    <label>
                        {t('Vai trò', 'Role')}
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
                    <button
                        className="primary"
                        onClick={() => {
                            const roles = revoke
                                ? selected.roles.filter((code) => code !== role)
                                : [...selected.roles, role];
                            setUsers(
                                users.map((user) =>
                                    user.id === selected.id
                                        ? { ...user, roles }
                                        : user,
                                ),
                            );
                            select(null);
                        }}
                    >
                        {verb} · {labels[role]}
                    </button>
                </Modal>
            )}
        </Workspace>
    );
}
