import type { TextName } from './texts';

/** Names that several routes give together with `<Texts>`. */

/** How a test and its parts are called: `components/exam/exam-labels.tsx`. */
export const examTexts = [
    'content.skill',
    'content.part',
    'content.allSkills',
    'content.oneSkill',
    'content.onePart',
    'content.noSkill',
] as const satisfies readonly TextName[];

/** What reaches a signed-in learner on any page: news, toasts, the room and the queue they are in. */
export const liveTexts = [
    ...examTexts,
    'identity.toast',
    'speaking.queue',
    'room.toast',
    'room.clock',
    'room.stillThere',
    'notifications',
] as const satisfies readonly TextName[];

/** The sidebar and the dock of the room. */
export const sidebarTexts = [
    'identity.profile',
    'identity.security',
    'identity.myTests',
    'identity.reviewTests',
    'identity.users',
    'identity.collapseSidebar',
    'identity.expandSidebar',
    'identity.accountMenu',
    'identity.signOut',
    'identity.practice',
    'identity.history',
    'identity.progress',
    'identity.review',
    'identity.decks',
    'identity.achievements',
    'identity.friends',
    'identity.menu',
    'identity.settings',
    'identity.plan',
    'identity.general',
    'identity.tokens.tab',
    'identity.myPosts',
    'identity.reviewBlog',
    'identity.reviewDecks',
    'home.title',
    'content.lessons.title',
    'practice.library.title',
    'mockExam.title',
    'speaking.title',
    'speaking.examiners.title',
    'league.title',
    'placement.title',
    'ideas.title',
    'adminBilling.orders',
    'billing.free',
    'billing.leftOf',
    'billing.given',
    'billing.givenOnly',
    'billing.features',
    'blog.read',
    'room.list.title',
    'room.alone.title',
    'room.dock',
    'room.call.turnOn',
    'room.call.turnOff',
    'room.admin.title',
    'intake.mine.title',
    'intake.review.title',
    'announcement.close',
    'admin.menu',
] as const satisfies readonly TextName[];

/** The fields of `features/identity/components/form-fields.tsx`. */
export const identityFormTexts = [
    'identity.validation',
    'identity.passwordRules',
    'identity.showPassword',
    'identity.hidePassword',
    'identity.verificationCode',
    'identity.backupCode',
    'identity.useBackupCode',
    'identity.useAuthenticatorApp',
] as const satisfies readonly TextName[];

/** What `features/identity/components/check-inbox.tsx` says after an e-mail. */
export const inboxTexts = [
    'identity.sending',
    'identity.checkInbox',
    'identity.checkInboxText',
    'identity.openMailbox',
    'identity.checkSpam',
    'identity.resendIn',
    'identity.resendEmail',
    'identity.wrongAddress',
] as const satisfies readonly TextName[];

/** Reading what a package brought: `features/intake/components/package-bar.tsx`. */
export const packageTexts = [
    'intake.question',
    'intake.group',
    'intake.finding',
    'intake.review.samples',
    'intake.review.sample',
    'intake.review.edited',
    'intake.review.nothing',
    'intake.review.position',
    'intake.review.next',
    'intake.review.back',
] as const satisfies readonly TextName[];
