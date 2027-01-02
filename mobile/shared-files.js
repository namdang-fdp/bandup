/**
 * The files of frontend/src that this app uses too: calculations without React, the DOM or an import
 * by the alias of the site. tests/shared-files.test.ts checks that they stay that way.
 */
module.exports.shared = [
    'lib/api/errors',
    'lib/dates',
    'lib/exam/exam-structure',
    'features/identity/schemas/identity',
    'features/identity/utils/profile',
    'features/practice/utils/clip-names',
    'features/practice/utils/speech',
    'features/practice/utils/words',
    'features/speaking/room/protocol',
    'features/speaking/room/resample',
    'features/speaking/room/state',
    'features/speaking/utils/topic',
    'features/practice/utils/essay-marks',
    'features/practice/utils/gradings',
    'features/vocabulary/utils/choices',
    'features/vocabulary/utils/cloze',
    'features/vocabulary/utils/match',
    'features/vocabulary/utils/playable',
    'features/vocabulary/utils/progress',
    'features/vocabulary/utils/text',
];
