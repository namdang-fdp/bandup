import {
    keepPreviousData,
    useMutation,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';
import { listTests, type Scope, type TestFilter } from '../api/tests';

/** Every query about tests starts with it, so one change refreshes them all. */
export const testsKey = 'tests';

export const useTests = (scope: Scope, filter: TestFilter) =>
    useQuery({
        queryKey: [testsKey, scope, 'list', filter],
        queryFn: () => listTests(scope, filter),
        placeholderData: keepPreviousData,
    });

/** A change to one test. The lists and the open test are read again afterwards. */
export function useTestAction<Input, Output>(
    action: (input: Input) => Promise<Output>,
) {
    const queries = useQueryClient();
    return useMutation({
        mutationFn: action,
        onSuccess: () =>
            void queries.invalidateQueries({ queryKey: [testsKey] }),
    });
}
