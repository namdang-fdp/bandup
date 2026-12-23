package com.bandup.modules.billing.service.impl;

import com.bandup.modules.billing.api.dto.FeatureAccess;
import com.bandup.modules.billing.dto.response.MyPlanResponse;
import com.bandup.modules.billing.dto.response.PlanResponse;
import com.bandup.modules.billing.entity.FeatureUsage;
import com.bandup.modules.billing.entity.Plan;
import com.bandup.modules.billing.entity.PlanFeature;
import com.bandup.modules.billing.entity.Subscription;
import com.bandup.modules.billing.enumType.SubscriptionStatus;
import com.bandup.modules.billing.mapper.PlanMapper;
import com.bandup.modules.billing.policy.PlanPolicy;
import com.bandup.modules.billing.repository.FeatureUsageRepository;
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
import java.util.UUID;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class SubscriptionServiceImpl implements SubscriptionService {
    PlanRepository plans;
    SubscriptionRepository subscriptions;
    FeatureUsageRepository usages;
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
        var current = current(userId, now);
        Plan plan = current == null ? plans.findByCode(Plan.FREE).orElseThrow() : current.getPlan();
        var startsAt = current == null ? null : current.getStartsAt();
        return new MyPlanResponse(
                plan.getCode(),
                plan.getName(),
                startsAt,
                current == null ? null : current.getEndsAt(),
                plan.getFeatures().stream()
                        .map(feature -> access(userId, feature, startsAt, now))
                        .toList());
    }

    /** Null on the free plan. */
    private Subscription current(UUID userId, Instant now) {
        return subscriptions
                .findByUserIdAndStatus(userId, SubscriptionStatus.ACTIVE)
                .filter(subscription -> subscription.isRunning(now))
                .orElse(null);
    }

    private FeatureAccess access(UUID userId, PlanFeature feature, Instant startsAt, Instant now) {
        var period = PlanPolicy.period(feature.getQuotaPeriod(), startsAt, now);
        int used =
                usages.findByUserIdAndFeatureCodeAndPeriodStart(
                                userId, feature.getFeatureCode(), period.start())
                        .map(FeatureUsage::getUsedCount)
                        .orElse(0);
        return new FeatureAccess(
                feature.getFeatureCode(),
                used < feature.getQuota() ? FeatureAccess.AVAILABLE : FeatureAccess.EXHAUSTED,
                feature.getQuota(),
                used,
                period.end());
    }
}
