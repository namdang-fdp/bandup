import { describe, expect, it } from 'vitest';
import { createJar, parseSetCookie } from '~/lib/api/cookies';
import { memory, session } from './server';

const now = Date.parse('2026-12-30T00:00:00Z');

describe('parseSetCookie', () => {
    it('splits joined headers, also around the comma of a date', () => {
        expect(
            parseSetCookie(
                `${session}=a.b%2Fc%3D; Path=/; Expires=Fri, 29 Jan 2027 00:00:00 GMT; HttpOnly; Secure, XSRF-TOKEN=t-1; Path=/`,
                now,
            ),
        ).toEqual([
            {
                name: session,
                value: 'a.b%2Fc%3D',
                expires: Date.parse('2027-01-29T00:00:00Z'),
            },
            { name: 'XSRF-TOKEN', value: 't-1', expires: null },
        ]);
    });
    it('prefers Max-Age to Expires', () => {
        const [cookie] = parseSetCookie(
            'a=1; Expires=Fri, 29 Jan 2027 00:00:00 GMT; Max-Age=60',
            now,
        );
        expect(cookie.expires).toBe(now + 60_000);
    });
    it('refuses cookies for other hosts and broken ones', () => {
        expect(parseSetCookie('a=1; Domain=dorriss.com', now)).toEqual([]);
        expect(parseSetCookie('nothing', now)).toEqual([]);
        expect(parseSetCookie(null, now)).toEqual([]);
    });
});

describe('jar', () => {
    it('keeps the session over a restart, but not the CSRF token', async () => {
        const storage = memory();
        const jar = createJar(storage);
        await jar.receive(
            `${session}=one; Max-Age=60, XSRF-TOKEN=t; Path=/`,
            jar.era,
        );
        expect(storage.text).not.toContain('XSRF');
        const next = createJar(storage);
        await next.load();
        expect(next.header()).toBe(`${session}=one`);
        expect(next.csrf()).toBeUndefined();
    });
    it('stores a renewed session', async () => {
        const storage = memory();
        const jar = createJar(storage);
        await jar.receive(`${session}=one; Max-Age=60`, jar.era);
        const { era } = jar;
        await jar.receive(`${session}=two; Max-Age=60`, era);
        expect(jar.era).toBe(era);
        const next = createJar(storage);
        await next.load();
        expect(next.header()).toBe(`${session}=two`);
    });
    it('deletes what the server deletes', async () => {
        const jar = createJar(memory());
        await jar.receive(`${session}=one; Max-Age=60`, jar.era);
        await jar.receive(`${session}=; Max-Age=0`, jar.era);
        expect(jar.hasSession()).toBe(false);
        expect(jar.header()).toBe('');
    });
    it('ignores an answer from before the last sign-out', async () => {
        const jar = createJar(memory());
        await jar.receive(`${session}=anna; Max-Age=60`, jar.era);
        const before = jar.era;
        await jar.endSession();
        await jar.receive(`${session}=binh; Max-Age=60`, jar.era);
        await jar.receive(`${session}=anna2; Max-Age=60`, before);
        expect(jar.header()).toBe(`${session}=binh`);
    });
    it('still recognises the phone after signing out', async () => {
        const storage = memory();
        const jar = createJar(storage);
        await jar.receive(
            `${session}=one; Max-Age=60, __Secure-bandup.device=d; Max-Age=60`,
            jar.era,
        );
        await jar.endSession();
        expect(jar.header()).toBe('__Secure-bandup.device=d');
        expect(storage.text).not.toContain('session_token');
    });
    it('starts signed out when the store cannot be read', async () => {
        const storage = memory('{broken');
        const jar = createJar(storage);
        await jar.load();
        expect(jar.hasSession()).toBe(false);
        expect(storage.text).toBeNull();
    });
    it('does not send an expired session', async () => {
        const jar = createJar(
            memory(
                JSON.stringify([{ name: session, value: 'old', expires: 1 }]),
            ),
        );
        await jar.load();
        expect(jar.hasSession()).toBe(false);
        expect(jar.header()).toBe('');
    });
});
