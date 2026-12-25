import type { SkillProgress } from '../api/analytics';

/** The part with the fewest right answers of all skills. Speaking cannot be practised yet. */
export const weakestOf = (skills: SkillProgress[]) =>
    skills
        .flatMap(({ skill, weak }) =>
            skill !== 'SPEAKING' && weak?.status === 'FOUND' && weak.partCode
                ? [
                      {
                          skill,
                          partCode: weak.partCode,
                          share: weak.right / weak.total,
                      },
                  ]
                : [],
        )
        .sort((a, b) => a.share - b.share)
        .at(0);
