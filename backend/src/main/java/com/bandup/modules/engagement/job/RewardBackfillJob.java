package com.bandup.modules.engagement.job;

import com.bandup.modules.engagement.repository.XpTotalRepository;
import com.bandup.modules.engagement.service.AchievementService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.jobrunr.jobs.annotations.Job;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * Gives learners from before there were rewards what they have reached. Once is enough; a second
 * run, after JobRunr has forgotten the first, gives nothing twice.
 */
@Slf4j
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class RewardBackfillJob {
    XpTotalRepository totals;
    AchievementService achievements;

    @Job(name = "Give earlier learners their speaking sessions", retries = 2)
    public void run() {
        for (UUID userId : totals.findUserIds()) {
            try {
                achievements.catchUp(userId);
            } catch (RuntimeException e) {
                // One learner's trouble must not keep the others waiting. Studying is the retry.
                log.error("No rewards for user {}", userId, e);
            }
        }
    }
}
