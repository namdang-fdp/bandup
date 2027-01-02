const fs = require('fs');
const path = require('path');
const {
    withAndroidManifest,
    withDangerousMod,
} = require('expo/config-plugins');

const domains = ['root', 'file', 'database', 'sharedpref', 'external'];
const none = domains
    .map((domain) => `<exclude domain="${domain}" path="." />`)
    .join('');
const rules = `<?xml version="1.0" encoding="utf-8"?>
<data-extraction-rules><cloud-backup>${none}</cloud-backup><device-transfer>${none}</device-transfer></data-extraction-rules>
`;

/**
 * `allowBackup: false` no longer stops a transfer from one phone to another since Android 12, so
 * these rules leave everything out of that too.
 */
module.exports = (config) =>
    withDangerousMod(
        withAndroidManifest(config, (config) => {
            const [application] = config.modResults.manifest.application;
            application.$['android:dataExtractionRules'] = '@xml/no_backup';
            return config;
        }),
        [
            'android',
            (config) => {
                const folder = path.join(
                    config.modRequest.platformProjectRoot,
                    'app/src/main/res/xml',
                );
                fs.mkdirSync(folder, { recursive: true });
                fs.writeFileSync(path.join(folder, 'no_backup.xml'), rules);
                return config;
            },
        ],
    );
