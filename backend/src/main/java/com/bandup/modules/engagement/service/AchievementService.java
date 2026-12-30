package com.bandup.modules.engagement.service;

import com.bandup.modules.engagement.dto.response.AchievementsResponse;

import java.time.LocalDate;
import java.util.UUID;

public interface AchievementService {
    AchievementsResponse get(UUID userId);

    /** Gives the badges the learner has reached by now. Part of the caller's transaction. */
    void award(UUID userId, LocalDate today);

    /** Does the same for somebody who may have got nothing at the time. */
    void catchUp(UUID userId);
}
