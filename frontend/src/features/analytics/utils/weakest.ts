import type { SkillProgress } from '../api/analytics';

/** The weak part of each skill, the fewest right answers first. Speaking cannot be practised yet. */
export const weakestFirst = (skills: SkillProgress[]) =>
    skills
        .flatMap(({ skill, weak }) =>
            skill !== 'SPEAKING' && weak?.status === 'FOUND' && weak.partCode
                ? [
                      {
                          skill,
                          partCode: weak.partCode,
                          right: weak.right,
                          total: weak.total,
                      },
                  ]
                : [],
        )
        .sort((a, b) => a.right / a.total - b.right / b.total);
