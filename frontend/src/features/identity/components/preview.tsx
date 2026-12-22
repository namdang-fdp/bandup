'use client';

import {
    createContext,
    useContext,
    useState,
    useSyncExternalStore,
    type ReactNode,
} from 'react';
import { usePathname, useRouter } from 'next/navigation';

export type Locale = 'vi' | 'en';
export type Translate = (vi: string, en: string) => string;
export type ProfileDraft = {
    name: string;
    exam: '' | 'VSTEP' | 'IELTS';
    level: string;
    date: string;
    zone: string;
    explanation: Locale;
};
const initialProfile: ProfileDraft = {
    name: 'An',
    exam: 'VSTEP',
    level: 'B2',
    date: '2027-03-14',
    zone: 'Asia/Ho_Chi_Minh',
    explanation: 'vi',
};
function usePreviewState() {
    const [locale, setLocale] = useState<Locale>('vi');
    const [profile, setProfile] = useState(initialProfile);
    const [mfa, setMfa] = useState(false);
    const [providers, setProviders] = useState<string[]>([]);
    const [sessions, setSessions] = useState([
        'Chrome · macOS',
        'Safari · iPhone',
        'Firefox · Windows',
    ]);
    const t: Translate = (vi, en) => (locale === 'vi' ? vi : en);
    const router = useRouter();
    function signOut() {
        setProfile(initialProfile);
        setMfa(false);
        setProviders([]);
        setSessions(['Chrome · macOS']);
        setLocale('vi');
        router.replace('/auth/login');
    }
    return {
        t,
        locale,
        setLocale,
        profile,
        setProfile,
        mfa,
        setMfa,
        providers,
        setProviders,
        sessions,
        setSessions,
        signOut,
    };
}
const Context = createContext<ReturnType<typeof usePreviewState> | null>(null);
export function useIdentity() {
    const context = useContext(Context);
    if (!context) throw new Error('Missing identity provider');
    return context;
}

// Keep sample forms inert until React can intercept submissions.
const subscribe = () => () => {};
export function Preview({ children }: { children: ReactNode }) {
    const hydrated = useSyncExternalStore(
        subscribe,
        () => true,
        () => false,
    );
    const state = usePreviewState();
    const { t, locale, setLocale } = state;
    const path = usePathname();
    const router = useRouter();
    const [scenario, setScenario] = useState('');
    const screens = [
        ['/auth/login', t('Đăng nhập', 'Sign in')],
        ['/auth/register', t('Đăng ký', 'Sign up')],
        ['/auth/verify-email', t('Xác minh email', 'Verify email')],
        ['/auth/2fa', '2FA'],
        ['/auth/forgot-password', t('Quên mật khẩu', 'Forgot password')],
        ['/reset-password', t('Đặt lại mật khẩu', 'Reset password')],
        ['/account/goal', t('Mục tiêu', 'Study goal')],
        ['/account', t('Hồ sơ', 'Profile')],
        ['/account/security', t('Bảo mật', 'Security')],
        ['/admin/users', t('Người dùng', 'Users')],
    ];
    const errors: Record<string, string> = {
        '401': t(
            'Kiểm tra lại thông tin đăng nhập hoặc mã xác nhận.',
            'Check your credentials or verification code.',
        ),
        '403': t(
            'Bạn không có quyền thực hiện thao tác này.',
            'You do not have permission to do this.',
        ),
        '429': t(
            'Bạn thao tác quá nhanh. Vui lòng thử lại sau.',
            'Too many requests. Please try again later.',
        ),
        '503': t(
            'Dịch vụ đang tạm gián đoạn.',
            'Service temporarily unavailable.',
        ),
        offline: t('Mất kết nối mạng.', 'You are offline.'),
    };
    return (
        <Context.Provider value={state}>
            <div lang={locale} className="identity">
                <title>
                    {screens.find(([url]) => url === path)?.[1] + ' · BandUp'}
                </title>
                <aside className="preview-bar">
                    <span>
                        {t(
                            'Bản xem thử · Không dùng thông tin thật',
                            'Preview · Use sample data only',
                        )}
                    </span>
                    <select
                        aria-label={t('Xem màn hình', 'Preview screen')}
                        value={path}
                        onChange={(e) => {
                            setScenario('');
                            router.push(e.target.value);
                        }}
                    >
                        {screens.map(([url, label]) => (
                            <option key={url} value={url}>
                                {label}
                            </option>
                        ))}
                    </select>
                    <select
                        aria-label={t('Trạng thái mẫu', 'Preview state')}
                        value={scenario}
                        onChange={(e) => setScenario(e.target.value)}
                    >
                        <option value="">{t('Mặc định', 'Default')}</option>
                        <option value="loading">
                            {t('Đang tải', 'Loading')}
                        </option>
                        {Object.keys(errors).map((code) => (
                            <option key={code}>{code}</option>
                        ))}
                    </select>
                    <button
                        className="text-action"
                        onClick={() => setLocale(locale === 'vi' ? 'en' : 'vi')}
                    >
                        {locale === 'vi' ? 'EN' : 'VI'}
                    </button>
                </aside>
                {scenario && (
                    <div role="alert" className="notice">
                        {errors[scenario] ?? t('Đang tải…', 'Loading…')}{' '}
                        <button
                            className="text-action"
                            onClick={() => setScenario('')}
                        >
                            {t('Quay lại', 'Go back')}
                        </button>
                    </div>
                )}
                <div className="preview-page" inert={!hydrated || !!scenario}>
                    {children}
                </div>
            </div>
        </Context.Provider>
    );
}
