'use client';

import { StatusScreen } from '@/components/status-screen';
import { Button } from '@/components/ui/button';
import './globals.css';

/** The root layout itself failed, so there are no translations to use: say it in both languages. */
export default function GlobalError() {
    return (
        <html lang="vi">
            <body>
                <title>Có lỗi rồi | BandUp</title>
                <StatusScreen
                    mood="sad"
                    title="Có lỗi rồi"
                    text="BandUp gặp sự cố. Tải lại trang giúp Bu nhé. Something went wrong. Please reload the page."
                >
                    <Button size="lg" onClick={() => location.reload()}>
                        Tải lại · Reload
                    </Button>
                </StatusScreen>
            </body>
        </html>
    );
}
