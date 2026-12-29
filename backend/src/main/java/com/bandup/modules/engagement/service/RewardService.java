package com.bandup.modules.engagement.service;

import com.bandup.modules.engagement.enumType.Badge;
import com.bandup.modules.engagement.enumType.BadgeKind;
import com.bandup.modules.engagement.policy.RewardPolicy.Goal;
import com.bandup.modules.engagement.policy.StreakPolicy.Streak;

import java.time.LocalDate;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/** Uses of the speaking room that studying earns. */
public interface RewardService {
    /**
     * Gives what the learner has reached by now and did not get yet. Part of the caller's
     * transaction, one for each learner at a time.
     */
    void reward(UUID userId, Streak streak, Map<Badge, LocalDate> earned);

    /** The closest that would give a speaking trial. Empty for those who cannot earn one. */
    Optional<Goal> next(
            UUID userId,
            Streak streak,
            Map<Badge, LocalDate> earned,
            Map<BadgeKind, Integer> reached);
}
