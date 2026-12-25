// payOS has no test environment. This stands in for it on a developer machine, signed like the real
// one (see backend/src/test/java/com/bandup/infrastructure/payment/PayOsServer.java).
// From the repository root: bun tools/fake-payos.ts   (Bun reads .env there; only fake keys pass)
// Then start the backend with BANDUP_PAYOS_BASE_URL=http://172.17.0.1:36309 (compose.dev.yml).
// Knobs: /control?status=500&delayMs=2000&webhookDelayMs=30000, /control?status=200 to undo.
import { createHmac } from 'node:crypto';

const key = process.env.PAYOS_CHECKSUM_KEY ?? '';
if (!key.startsWith('fake'))
    throw new Error('PAYOS_CHECKSUM_KEY must be a made-up key starting with "fake"');
// The default bridge of Docker: containers and this machine reach it, the local network does not.
const hostname = process.env.FAKE_PAYOS_HOST ?? '172.17.0.1';
const port = Number(process.env.FAKE_PAYOS_PORT ?? 36309);
const webhookUrl =
    process.env.FAKE_PAYOS_WEBHOOK_URL ??
    `http://127.0.0.1:${process.env.BACKEND_PORT ?? 8080}/api/v1/billing/payos/webhook`;

type Link = {
    amount: number;
    returnUrl: string;
    cancelUrl: string;
    expiredAt: number;
    status: 'PENDING' | 'PAID' | 'CANCELLED' | 'EXPIRED';
};
const links = new Map<number, Link>();
const knobs = { status: 200, delayMs: 0, webhookDelayMs: 0 };

function sign(data: Record<string, unknown>) {
    const text = Object.keys(data)
        .sort()
        .map((name) => {
            const value = data[name] ?? '';
            return `${name}=${typeof value === 'object' ? JSON.stringify(value) : value}`;
        })
        .join('&');
    return createHmac('sha256', key).update(text).digest('hex');
}

const signed = (data: Record<string, unknown>) =>
    Response.json({ code: '00', desc: 'success', data, signature: sign(data) });

const statusOf = (link: Link) =>
    link.status === 'PENDING' && link.expiredAt * 1000 < Date.now()
        ? 'EXPIRED'
        : link.status;

async function api(request: Request, path: string) {
    await Bun.sleep(knobs.delayMs);
    if (knobs.status !== 200)
        return Response.json(
            { code: '20', desc: 'fake failure' },
            { status: knobs.status },
        );
    if (request.method === 'POST') {
        const { orderCode, amount, description, returnUrl, cancelUrl, expiredAt } =
            await request.json();
        links.set(orderCode, {
            amount,
            returnUrl,
            cancelUrl,
            expiredAt,
            status: 'PENDING',
        });
        console.log(`link ${orderCode} for ${amount}`);
        return signed({
            bin: '970422',
            accountNumber: '1',
            accountName: 'BANDUP',
            amount,
            description,
            orderCode,
            currency: 'VND',
            paymentLinkId: `link-${orderCode}`,
            status: 'PENDING',
            checkoutUrl: `http://${hostname}:${port}/pay/${orderCode}`,
            qrCode: 'qr',
        });
    }
    const orderCode = Number(path.split('/').pop());
    const link = links.get(orderCode);
    if (!link)
        return Response.json({ code: '101', desc: 'Mã thanh toán không tồn tại' });
    const paid = link.status === 'PAID' ? link.amount : 0;
    return signed({
        id: `link-${orderCode}`,
        orderCode,
        amount: link.amount,
        amountPaid: paid,
        amountRemaining: link.amount - paid,
        status: statusOf(link),
        createdAt: new Date().toISOString(),
        transactions: [],
    });
}

async function webhook(orderCode: number, amount: number) {
    await Bun.sleep(knobs.webhookDelayMs);
    const data = {
        orderCode,
        amount,
        description: 'BANDUP',
        accountNumber: '12345678',
        reference: `TF${orderCode}`,
        transactionDateTime: new Date().toISOString().slice(0, 19).replace('T', ' '),
        currency: 'VND',
        paymentLinkId: `link-${orderCode}`,
        code: '00',
        desc: 'Thành công',
        counterAccountBankId: '',
        counterAccountBankName: '',
        counterAccountName: 'NGUYEN VAN PAYER',
        counterAccountNumber: '9988776655',
        virtualAccountName: null,
        virtualAccountNumber: '',
    };
    const answer = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
            code: '00',
            desc: 'success',
            success: true,
            data,
            signature: sign(data),
        }),
    });
    console.log(`webhook ${orderCode}: ${answer.status}`);
}

const actions = {
    paid: 'Trả tiền',
    cancelled: 'Huỷ',
    silent: 'Trả nhưng không báo webhook',
    expired: 'Để quá hạn',
};

function pay(method: string, orderCode: number, action?: string) {
    const link = links.get(orderCode);
    if (!link) return new Response('Unknown order', { status: 404 });
    if (method !== 'POST') {
        const buttons = Object.entries(actions)
            .map(
                ([name, text]) =>
                    `<form method="post" action="/pay/${orderCode}/${name}"><button>${text}</button></form>`,
            )
            .join('');
        return new Response(
            `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Fake payOS</title><h1>Fake payOS</h1><p>Đơn ${orderCode} · ${link.amount}đ · ${statusOf(link)}</p>${buttons}`,
            { headers: { 'content-type': 'text/html; charset=utf-8' } },
        );
    }
    const cancel = action === 'cancelled';
    if (statusOf(link) === 'PENDING') {
        link.status =
            action === 'cancelled'
                ? 'CANCELLED'
                : action === 'expired'
                  ? 'EXPIRED'
                  : 'PAID';
        if (action === 'paid')
            webhook(orderCode, link.amount).catch((e) => console.error(e));
    }
    // The real one adds these, and the site must not believe them.
    const back = new URL(cancel ? link.cancelUrl : link.returnUrl);
    back.search = new URLSearchParams({
        code: '00',
        cancel: String(cancel),
        status: link.status,
        orderCode: String(orderCode),
    }).toString();
    return Response.redirect(back.href, 303);
}

Bun.serve({
    hostname,
    port,
    idleTimeout: 60,
    fetch(request) {
        const { pathname, searchParams } = new URL(request.url);
        if (pathname.startsWith('/v2/payment-requests'))
            return api(request, pathname);
        const [, first, code, action] = pathname.split('/');
        if (first === 'pay') return pay(request.method, Number(code), action);
        if (first === 'control') {
            for (const name of Object.keys(knobs) as (keyof typeof knobs)[])
                if (searchParams.has(name))
                    knobs[name] = Number(searchParams.get(name));
            return Response.json(knobs);
        }
        return new Response('Not found', { status: 404 });
    },
});
console.log(`fake payOS on http://${hostname}:${port}, webhooks to ${webhookUrl}`);
