package com.bandup.modules.billing.service.impl;

import com.bandup.modules.billing.api.dto.FeatureAccess;
import com.bandup.modules.billing.dto.response.MyPlanResponse;
import com.bandup.modules.billing.dto.response.PlanResponse;
import com.bandup.modules.billing.entity.Plan;
import com.bandup.modules.billing.entity.PlanFeature;
import com.bandup.modules.billing.entity.Subscription;
import com.bandup.modules.billing.enumType.SubscriptionStatus;
import com.bandup.modules.billing.mapper.PlanMapper;
import com.bandup.modules.billing.policy.PlanPolicy;
import com.bandup.modules.billing.repository.FeatureUsageRepository;
import com.bandup.modules.billing.repository.FreeAiClaimRepository;
import com.bandup.modules.billing.repository.PlanRepository;
import com.bandup.modules.billing.repository.SubscriptionRepository;
import com.bandup.modules.billing.service.SubscriptionService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class SubscriptionServiceImpl implements SubscriptionService {
    PlanRepository plans;
    SubscriptionRepository subscriptions;
    FeatureUsageRepository usages;
    FreeAiClaimRepository claims;
    PlanMapper mapper;

    @Override
    @Transactional(readOnly = true)
    public List<PlanResponse> onSale() {
        return plans.findByOnSaleTrueOrderByPriceVnd().stream().map(mapper::toResponse).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public MyPlanResponse mine(UUID userId) {
        var now = Instant.now();
        var current = current(userId);
        var plan = plan(current);
        var startsAt = current.map(Subscription::getStartsAt).orElse(null);
        boolean unclaimed = plan.isFree() && !claims.existsById(userId);
        return new MyPlanResponse(
                plan.getCode(),
                plan.getName(),
                startsAt,
                current.map(Subscription::getEndsAt).orElse(null),
                plan.getFeatures().stream()
                        .map(feature -> access(userId, feature, startsAt, now, unclaimed))
                        .toList());
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<Subscription> current(UUID userId) {
        return subscriptions
                .findByUserIdAndStatus(userId, SubscriptionStatus.ACTIVE)
                .filter(subscription -> subscription.isRunning(Instant.now()));
    }

    @Override
    @Transactional(readOnly = true)
    public Plan plan(Optional<Subscription> current) {
        return current.map(Subscription::getPlan)
                .orElseGet(() -> plans.findByCode(Plan.FREE).orElseThrow());
    }

    private FeatureAccess access(
            UUID userId, PlanFeature feature, Instant startsAt, Instant now, boolean unclaimed) {
        var period = PlanPolicy.period(feature.getQuotaPeriod(), startsAt, now);
        int used = usages.findUsed(userId, feature.getFeatureCode(), period.start()).orElse(0);
        String status;
        if (unclaimed) status = FeatureAccess.CLAIM_REQUIRED;
        else if (used >= feature.getQuota()) status = FeatureAccess.EXHAUSTED;
        else status = FeatureAccess.AVAILABLE;
        return new FeatureAccess(
                feature.getFeatureCode(), status, feature.getQuota(), used, period.end());
    }
}
