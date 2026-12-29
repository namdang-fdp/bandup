package com.bandup.modules.engagement.service.impl;

import com.bandup.modules.billing.api.BillingApi;
import com.bandup.modules.engagement.enumType.Badge;
import com.bandup.modules.engagement.enumType.BadgeKind;
import com.bandup.modules.engagement.policy.RewardPolicy;
import com.bandup.modules.engagement.policy.RewardPolicy.Goal;
import com.bandup.modules.engagement.policy.StreakPolicy.Streak;
import com.bandup.modules.engagement.service.NotificationService;
import com.bandup.modules.engagement.service.RewardService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class RewardServiceImpl implements RewardService {
    BillingApi billing;
    NotificationService notifications;

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void reward(UUID userId, Streak streak, Map<Badge, LocalDate> earned) {
        RewardPolicy.pass(streak)
                .ifPresent(
                        source -> billing.grant(userId, BillingApi.SPEAKING_FAST_PASS, 1, source));
        for (String source : RewardPolicy.trials(earned, streak))
            if (billing.grant(userId, BillingApi.SPEAKING_TRIAL, 1, source))
                notifications.addSpeakingEarned(idOf(userId, source), userId, Instant.now());
    }

    /** The same for the same milestone, as for an event that arrives twice. */
    private static UUID idOf(UUID userId, String source) {
        return UUID.nameUUIDFromBytes(
                ("speaking-earned:" + userId + ":" + source).getBytes(StandardCharsets.UTF_8));
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<Goal> next(
            UUID userId,
            Streak streak,
            Map<Badge, LocalDate> earned,
            Map<BadgeKind, Integer> reached) {
        return RewardPolicy.ahead(earned, reached, streak).stream()
                .filter(goal -> billing.mayEarn(userId, BillingApi.SPEAKING_TRIAL, goal.source()))
                .findFirst();
    }
}
