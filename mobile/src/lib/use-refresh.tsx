import { useState } from 'react';
import { RefreshControl } from 'react-native';
import { colors } from '~/theme';

/** Pulling the page down reads it again. Only a pull shows the ring, not every later check. */
export function useRefresh(refetch: () => Promise<unknown>) {
    const [pulled, setPulled] = useState(false);
    return (
        <RefreshControl
            refreshing={pulled}
            colors={[colors.primary]}
            onRefresh={() => {
                setPulled(true);
                void refetch().finally(() => setPulled(false));
            }}
        />
    );
}
