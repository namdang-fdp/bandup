import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
    // tsconfig keeps JSX for Next, so compile it here.
    oxc: { jsx: { runtime: 'automatic' } },
    resolve: {
        alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    test: { include: ['src/**/*.test.{ts,tsx}'] },
});
