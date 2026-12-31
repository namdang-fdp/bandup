import { getTranslations } from 'next-intl/server';
import { PersonPage } from '@/features/admin/components/person-page';
import { AccountActions } from '@/features/identity/components/account-actions';
import { AccountErasure } from '@/features/identity/components/account-erasure';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { identityFormTexts } from '@/i18n/text-groups';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('admin.person'))('title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    return (
        <Texts
            names={[
                ...identityFormTexts,
                'identity.invalidProof',
                'identity.close',
                'identity.saving',
                'identity.working',
                'identity.emailExample',
                'identity.chooseDate',
                'identity.clearDate',
                'identity.learner',
                'identity.reviewer',
                'identity.admin',
                'identity.revokeRole',
                'identity.grantRole',
                'identity.actions',
                'identity.editRoles',
                'identity.changeOneRoleAtATime',
                'identity.role',
                'identity.theirEmail',
                'identity.reason',
                'identity.yourCodeHint',
                'identity.securityActions',
                'identity.erasure',
                'content.list',
                'adminBilling.plan',
                'adminBilling.saving',
                'adminBilling.free',
                'adminBilling.until',
                'adminBilling.editPlan',
                'adminBilling.planOf',
                'adminBilling.currentPlan',
                'adminBilling.endsOn',
                'adminBilling.replacesAtOnce',
                'adminBilling.takeAway',
                'adminBilling.grant',
                'admin',
            ]}
        >
            <PermissionGate permission="user:manage">
                <PersonPage
                    key={id}
                    userId={id}
                    actions={<AccountActions userId={id} />}
                    notice={<AccountErasure userId={id} />}
                />
            </PermissionGate>
        </Texts>
    );
}
