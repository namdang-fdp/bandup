import {
    keepPreviousData,
    useMutation,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';
import { gooeyToast } from '@/components/ui/goey-toaster';
import {
    read,
    readPage,
    write,
    type AdminAction,
    type AiUsage,
    type Alert,
    type BusyHour,
    type Days,
    type FailedJob,
    type Failure,
    type FeatureCode,
    type FeatureLevel,
    type FeaturePerson,
    type FeatureRow,
    type FreeTier,
    type GiveUses,
    type GivenUses,
    type Money,
    type Online,
    type PageUse,
    type PeopleQuery,
    type Person,
    type PersonRow,
    type Retention,
    type RouteUse,
    type Setting,
    type SettingCode,
    type System,
    type TrafficDay,
} from '../api/admin';

const root = 'admin';
/** What changes by itself is asked for again while somebody looks at it. */
const live = { refetchInterval: 20_000 } as const;

const useRead = <T>(path: string, params?: object, options?: object) =>
    useQuery({
        queryKey: [root, path, params],
        queryFn: () => read<T>(path, params),
        placeholderData: keepPreviousData,
        ...options,
    });
const useList = <T>(path: string, params?: object, options?: object) =>
    useQuery({
        queryKey: [root, path, params],
        queryFn: () => readPage<T>(path, params),
        placeholderData: keepPreviousData,
        ...options,
    });

export const useOnline = () =>
    useRead<Online>('traffic/online', undefined, live);
export const useTrafficDays = (days: Days) =>
    useRead<TrafficDay[]>('traffic/days', days);
export const useBusyHours = () => useRead<BusyHour[]>('traffic/hours');
export const usePageUse = (days: Days) =>
    useRead<PageUse[]>('traffic/pages', days);
export const useRouteUse = (days: Days) =>
    useRead<RouteUse[]>('traffic/routes', days);
export const useRetention = () => useRead<Retention[]>('traffic/retention');
export const useFunnel = (days: Days) =>
    useRead<{ joined: number; learned: number; paid: number }>(
        'traffic/funnel',
        days,
    );
export const useFailures = (params: {
    req?: string;
    userId?: string;
    page?: number;
    size: number;
}) => useList<Failure>('traffic/failures', params);

export const usePeople = (params: PeopleQuery, enabled = true) =>
    useList<PersonRow>('people', params, { enabled });
export const usePerson = (id: string) =>
    useRead<Person>(`people/${encodeURIComponent(id)}`);

export const useAiUsage = (days: Days, userId?: string, enabled = true) =>
    useRead<AiUsage[]>('ai/usage', { ...days, userId }, { enabled });
export const useAiUsers = (days: Days) =>
    useRead<{ userId: string; name: string; usd: number; calls: number }[]>(
        'ai/users',
        days,
    );
export const useFreeTier = (enabled = true) =>
    useRead<FreeTier>('ai/free-tier', undefined, { enabled });
export const useMoney = (days: Days, enabled = true) =>
    useRead<Money>('billing/money', days, { enabled });

export const useAlerts = (page: number, size: number) =>
    useList<Alert>('alerts', { page, size }, live);
export const useSystem = () => useRead<System>('system', undefined, live);
export const useFailedJobs = () => useRead<FailedJob[]>('system/jobs');
export const useHistory = (params: {
    targetId?: string;
    page?: number;
    size: number;
}) => useList<AdminAction>('history', params);

export const useFeatures = () => useRead<FeatureRow[]>('features');
export const useFeaturePeople = (feature: FeatureCode) =>
    useRead<FeaturePerson[]>(`features/${feature}/people`);
export const useFeaturesOf = (userId: string) =>
    useRead<FeaturePerson[]>(`users/${encodeURIComponent(userId)}/features`);
export const useSettings = () => useRead<Setting[]>('settings');
export const useGivenUses = (userId: string, enabled: boolean) =>
    useRead<GivenUses[]>(
        `billing/users/${encodeURIComponent(userId)}/uses`,
        undefined,
        { enabled },
    );

/** Every number here may depend on every change, and there is one administrator looking. */
function useChange<Values, Result = unknown>(
    change: (values: Values) => Promise<Result>,
) {
    const queries = useQueryClient();
    return useMutation({
        mutationFn: change,
        onSettled: () => queries.invalidateQueries({ queryKey: [root] }),
    });
}

export const useSetLevel = () =>
    useChange(
        ({ feature, level }: { feature: FeatureCode; level: FeatureLevel }) =>
            write('put', `features/${feature}`, { level }),
    );
export const useChoosePerson = () =>
    useChange(
        ({
            feature,
            userId,
            ...body
        }: {
            feature: FeatureCode;
            userId: string;
            endsAt?: string;
            note?: string;
        }) => write('put', `features/${feature}/people/${userId}`, body),
    );
export const useDropPerson = () =>
    useChange(({ feature, userId }: { feature: FeatureCode; userId: string }) =>
        write('delete', `features/${feature}/people/${userId}`),
    );
export const useSaveSettings = () =>
    useChange((amounts: Partial<Record<SettingCode, number | null>>) =>
        write('put', 'settings', { amounts }),
    );
export const useGiveUses = (userId: string) =>
    useChange((body: GiveUses) =>
        write('post', `billing/users/${userId}/uses`, body),
    );
export const useWithdrawUses = (userId: string) =>
    useChange((id: string) =>
        write('delete', `billing/users/${userId}/uses/${id}`),
    );
export const useJobAction = () =>
    useChange(({ id, again }: { id: string; again: boolean }) =>
        again
            ? write('post', `system/jobs/${id}/retry`)
            : write('delete', `system/jobs/${id}`),
    );

type Notice = { text: string; textEn: string | null; endsAt: string | null };
/** The one that shows now. An empty text means there is none, as a query must not answer nothing. */
export const useCurrentNotice = () =>
    useQuery({
        queryKey: [root, 'announcement'],
        queryFn: () =>
            read<Notice | undefined>('announcement').then(
                (notice) => notice ?? { text: '', textEn: null, endsAt: null },
            ),
    });
export const useAnnounce = () =>
    useChange(
        (body: { text: string; textEn?: string; endsAt?: string } | null) =>
            body
                ? write('put', 'announcement', body)
                : write('delete', 'announcement'),
    );

/** How much waits in one queue. */
export const useWaiting = (path: string, params: object, enabled: boolean) =>
    useQuery({
        queryKey: [root, 'waiting', path, params],
        enabled,
        queryFn: () =>
            readPage<unknown>(path, { ...params, size: 1 }).then(
                ({ meta }) => meta.total,
            ),
    });

export const said = (title: string, text: string) =>
    gooeyToast.success(title, text);
