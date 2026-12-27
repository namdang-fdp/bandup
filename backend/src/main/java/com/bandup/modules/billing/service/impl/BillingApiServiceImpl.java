package com.bandup.modules.billing.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.modules.billing.api.BillingApi;
import com.bandup.modules.billing.api.dto.FeatureAccess;
import com.bandup.modules.billing.entity.FeatureHold;
import com.bandup.modules.billing.entity.Subscription;
import com.bandup.modules.billing.enumType.HoldStatus;
import com.bandup.modules.billing.exception.BillingError;
import com.bandup.modules.billing.policy.FreeAiPolicy;
import com.bandup.modules.billing.policy.PlanPolicy;
import com.bandup.modules.billing.repository.FeatureHoldRepository;
import com.bandup.modules.billing.repository.FeatureUsageRepository;
import com.bandup.modules.billing.repository.FreeAiClaimRepository;
import com.bandup.modules.billing.repository.FreeAiDayRepository;
import com.bandup.modules.billing.service.SubscriptionService;
import com.bandup.modules.control.api.ControlApi;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Collections;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class BillingApiServiceImpl implements BillingApi {
    SubscriptionService subscriptions;
    FeatureHoldRepository holds;
    FeatureUsageRepository usages;
    FreeAiClaimRepository claims;
    FreeAiDayRepository freeDays;
    ControlApi control;

    @Override
    @Transactional(readOnly = true)
    public FeatureAccess access(UUID userId, String feature) {
        return subscriptions.mine(userId).features().stream()
                .filter(access -> access.feature().equals(feature))
                .findFirst()
                .orElseGet(() -> new FeatureAccess(feature, FeatureAccess.LOCKED, 0, 0, null));
    }

    // Every refusal rolls back whatever this took before it.
    @Override
    @Transactional
    public void hold(UUID requestId, UUID userId, String featureCode) {
        // Looked up first: a repeated request stays valid after the plan ended.
        if (alreadyHeld(requestId, userId, featureCode)) return;
        var now = Instant.now();
        var current = subscriptions.current(userId);
        var plan = subscriptions.plan(current);
        var feature =
                plan.feature(featureCode)
                        .orElseThrow(() -> new ApiException(BillingError.FEATURE_LOCKED, null));
        if (plan.isFree() && !claims.existsById(userId))
            throw new ApiException(BillingError.FREE_AI_NOT_CLAIMED, null);
        var period =
                PlanPolicy.period(
                        feature.getQuotaPeriod(),
                        current.map(Subscription::getStartsAt).orElse(null),
                        now);
        if (holds.insertIfAbsent(requestId, userId, featureCode, period.start(), now) == 0) {
            if (!alreadyHeld(requestId, userId, featureCode)) throw new IllegalStateException();
            return;
        }
        usages.insertIfAbsent(userId, featureCode, period.start(), now);
        if (usages.take(userId, featureCode, period.start(), feature.getQuota(), now) == 0)
            throw new ApiException(
                    BillingError.QUOTA_EXCEEDED,
                    Collections.singletonMap("resetsAt", period.end()));
        if (plan.isFree()) takeFromToday(featureCode, now);
    }

    private boolean alreadyHeld(UUID requestId, UUID userId, String featureCode) {
        var hold = holds.findById(requestId).orElse(null);
        if (hold == null) return false;
        if (!hold.getUserId().equals(userId)
                || !hold.getFeatureCode().equals(featureCode)
                || hold.getStatus() == HoldStatus.RELEASED)
            throw new IllegalStateException("Request id " + requestId + " was used before");
        return true;
    }

    private void takeFromToday(String featureCode, Instant now) {
        var today = LocalDate.ofInstant(now, PlanPolicy.ZONE);
        int limit =
                FreeAiPolicy.limitOf(featureCode)
                        .flatMap(control::amount)
                        .map(BigDecimal::intValueExact)
                        .orElse(0);
        freeDays.insertIfAbsent(today, featureCode);
        if (freeDays.take(today, featureCode, limit) == 0)
            throw new ApiException(BillingError.FREE_AI_SOLD_OUT, null);
    }

    @Override
    @Transactional
    public void commit(UUID requestId) {
        if (holds.close(requestId, HoldStatus.COMMITTED, Instant.now()) == 0
                && known(requestId).getStatus() == HoldStatus.RELEASED)
            log.warn("AI request {} finished after its use was given back", requestId);
    }

    @Override
    @Transactional
    public void release(UUID requestId) {
        var now = Instant.now();
        boolean released = holds.close(requestId, HoldStatus.RELEASED, now) == 1;
        var hold = known(requestId);
        if (released)
            usages.giveBack(hold.getUserId(), hold.getFeatureCode(), hold.getPeriodStart(), now);
    }

    private FeatureHold known(UUID requestId) {
        return holds.findById(requestId)
                .orElseThrow(() -> new IllegalStateException("Unknown request id " + requestId));
    }
}
