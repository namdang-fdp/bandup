import {
    FacebookIcon,
    GitHubIcon,
    GoogleIcon,
} from '@/components/icons/social-icons';

const known = {
    google: { name: 'Google', Icon: GoogleIcon, className: '' },
    facebook: {
        name: 'Facebook',
        Icon: FacebookIcon,
        className: 'text-[#0866ff]',
    },
    github: { name: 'GitHub', Icon: GitHubIcon, className: 'text-foreground' },
};

/** Names and logos for the provider ids the auth service reports. Unknown ids are skipped. */
export const describeProviders = (ids: string[]) =>
    (Object.keys(known) as (keyof typeof known)[])
        .filter((id) => ids.includes(id))
        .map((id) => ({ id, ...known[id] }));
