'use client';

import { Check, Copy } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useState, useSyncExternalStore } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Workspace } from '@/components/workspace';

const token = 'bup_…';
const wishes = ['deck', 'test', 'fix'] as const;

/** How to let an AI of the reader's own send content over MCP (BAND-103). */
export function ConnectAi() {
    const t = useTranslations('identity.connect');
    const url = `${useOrigin()}/api/v1/mcp`;
    return (
        <Workspace
            title={t('title')}
            description={t('text')}
            back={{ href: '/account/tokens', text: t('back') }}
        >
            <Card>
                <CardHeader>
                    <CardTitle>
                        <h2 className="text-2xl">{t('before')}</h2>
                    </CardTitle>
                    <CardDescription>{t('beforeText')}</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4">
                    <Code label={t('address')} text={url} />
                    <Button asChild className="justify-self-start">
                        <Link href="/account/tokens">{t('toTokens')}</Link>
                    </Button>
                </CardContent>
            </Card>
            <Way name="claudeCode" tried>
                <Code
                    label={t('command')}
                    text={`claude mcp add --scope user --transport http bandup ${url} --header "Authorization: Bearer ${token}"`}
                />
            </Way>
            <Way name="codex" tried>
                <Code
                    label={t('command')}
                    text={`codex mcp add bandup --url ${url} --bearer-token-env-var BANDUP_TOKEN`}
                />
            </Way>
            <Way name="claudeWeb">
                <ol className="grid list-decimal gap-2 pl-5">
                    {(['open', 'url', 'key'] as const).map((step) => (
                        <li key={step}>{t(`claudeWeb.${step}`)}</li>
                    ))}
                </ol>
            </Way>
            <Card>
                <CardHeader>
                    <CardTitle>
                        <h2 className="text-2xl">{t('say.title')}</h2>
                    </CardTitle>
                    <CardDescription>{t('say.text')}</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4">
                    {wishes.map((wish) => (
                        <Code
                            key={wish}
                            label={t(`say.${wish}Label`)}
                            text={t(`say.${wish}`)}
                            prose
                        />
                    ))}
                </CardContent>
            </Card>
        </Workspace>
    );
}

/** Only the browser knows it. */
const useOrigin = () =>
    useSyncExternalStore(
        () => () => {},
        () => location.origin,
        () => '',
    );

function Way({
    name,
    tried = false,
    children,
}: {
    name: 'claudeCode' | 'codex' | 'claudeWeb';
    /** Somebody at BandUp connected with it and sent something. */
    tried?: boolean;
    children: React.ReactNode;
}) {
    const t = useTranslations('identity.connect');
    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex flex-wrap items-center gap-3">
                    <h2 className="text-2xl">{t(`${name}.title`)}</h2>
                    <Badge
                        className={
                            tried
                                ? 'bg-success-soft text-success'
                                : 'bg-muted text-muted-foreground'
                        }
                    >
                        {t(tried ? 'tried' : 'untried')}
                    </Badge>
                </CardTitle>
                <CardDescription>{t(`${name}.text`)}</CardDescription>
            </CardHeader>
            <CardContent>{children}</CardContent>
        </Card>
    );
}

function Code({
    label,
    text,
    prose = false,
}: {
    label: string;
    text: string;
    /** A sentence for a person, not a command. */
    prose?: boolean;
}) {
    const t = useTranslations('identity.connect');
    const [copied, setCopied] = useState(false);
    return (
        <div className="grid min-w-0 gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-extrabold">{label}</p>
                <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`${t('copy')}: ${label}`}
                    onClick={() =>
                        // Without https there is no clipboard; the text can be selected.
                        void navigator.clipboard
                            ?.writeText(text)
                            .then(() => setCopied(true))
                    }
                >
                    {copied ? <Check /> : <Copy />}
                    <span aria-live="polite">
                        {t(copied ? 'copied' : 'copy')}
                    </span>
                </Button>
            </div>
            <p
                className={`bg-muted rounded-2xl p-4 select-all ${prose ? 'break-words' : 'font-mono text-sm break-all'}`}
            >
                {text}
            </p>
        </div>
    );
}
