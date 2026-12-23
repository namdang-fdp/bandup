import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
    resolve: {
        alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    // Tests need no styles, and Vite cannot load Tailwind's Next.js plugin list.
    css: { postcss: {} },
    test: {
        include: ['tests/unit/**/*.test.{ts,tsx}'],
        // Checks that walk all over a map take seconds when the machine is busy.
        testTimeout: 15_000,
    },
});
