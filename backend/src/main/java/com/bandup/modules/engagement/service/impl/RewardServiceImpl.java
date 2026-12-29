package com.bandup.modules.engagement.service.impl;

import com.bandup.modules.billing.api.BillingApi;
import com.bandup.modules.engagement.policy.RewardPolicy;
import com.bandup.modules.engagement.policy.StreakPolicy.Streak;
import com.bandup.modules.engagement.service.RewardService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class RewardServiceImpl implements RewardService {
    BillingApi billing;

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void reward(UUID userId, Streak streak) {
        RewardPolicy.pass(streak)
                .ifPresent(
                        source -> billing.grant(userId, BillingApi.SPEAKING_FAST_PASS, 1, source));
    }
}
