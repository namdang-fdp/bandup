package com.bandup.modules.engagement.service;

import com.bandup.modules.engagement.policy.StreakPolicy.Streak;

import java.util.UUID;

/** Uses that studying earns. Working something out again earns nothing twice. */
public interface RewardService {
    /** In the transaction that noted the study, one at a time for each learner. */
    void reward(UUID userId, Streak streak);
}
