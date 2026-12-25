import { NextIntlClientProvider } from 'next-intl';
import { renderToString } from 'react-dom/server';
import { expect, it } from 'vitest';
import { ApiError, toApiError } from '@/lib/api/errors';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import messages from '../../../../messages/vi.json';

function message(error: unknown) {
    const Message = () => useErrorMessage()(error);
    return renderToString(
        <NextIntlClientProvider locale="vi" messages={messages}>
            <Message />
        </NextIntlClientProvider>,
    );
}

it.each([
    [toApiError(403), messages.errors.FORBIDDEN],
    [toApiError(429, '', '37'), 'Bạn thao tác quá nhanh. Thử lại sau 37 giây.'],
    [toApiError(429), 'Bạn thao tác quá nhanh. Thử lại sau 60 giây.'],
    [toApiError(429, '', '61'), 'Bạn thao tác quá nhanh. Thử lại sau 2 phút.'],
    [new ApiError(400, 'SECRET_DETAIL'), messages.errors.UNKNOWN],
    [new ApiError(400, 'a.b'), messages.errors.UNKNOWN],
    [new Error('secret detail'), messages.errors.UNKNOWN],
])('%s reads as "%s"', (error, expected) => {
    expect(message(error)).toBe(expected);
});
