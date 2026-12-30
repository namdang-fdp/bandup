const { defineConfig, globalIgnores } = require('eslint/config');
const expo = require('eslint-config-expo/flat');
const typescript = require('@typescript-eslint/eslint-plugin');
const { shared } = require('./shared-files');

const site = '(\\.\\./)+frontend/';
const only = `(?!messages/(vi|en)\\.json$|src/(${shared.join('|')})$)`;

module.exports = defineConfig([
    expo,
    globalIgnores(['dist/', 'android/', 'src/lib/api/schema.d.ts']),
    {
        files: ['**/*.ts', '**/*.tsx'],
        plugins: { '@typescript-eslint': typescript },
        rules: {
            '@typescript-eslint/no-restricted-imports': [
                'error',
                {
                    patterns: [
                        {
                            regex: `${site}${only}`,
                            message:
                                'From the site only its words and the files listed in shared-files.js.',
                        },
                        {
                            regex: '^@/',
                            message: 'That is the site. This app is ~/.',
                        },
                        {
                            regex: '^lucide-react-native$',
                            allowTypeImports: true,
                            message: 'Add the icon to components/icons.ts.',
                        },
                    ],
                },
            ],
        },
    },
    {
        files: ['src/components/icons.ts'],
        rules: { 'import/no-unresolved': 'off' },
    },
]);
