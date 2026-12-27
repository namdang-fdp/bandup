import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createToken, listTokens, revokeToken } from '../api/tokens';

const tokensKey = 'tokens';

export const useTokens = (userId: string) =>
    useQuery({ queryKey: [tokensKey, userId], queryFn: listTokens });

function useTokenAction<Input, Output>(
    action: (input: Input) => Promise<Output>,
) {
    const queries = useQueryClient();
    return useMutation({
        mutationFn: action,
        // Nothing keeps the answer: it holds the token.
        gcTime: 0,
        onSuccess: () =>
            void queries.invalidateQueries({ queryKey: [tokensKey] }),
    });
}

export const useCreateToken = () => useTokenAction(createToken);
export const useRevokeToken = () => useTokenAction(revokeToken);
