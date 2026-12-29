package com.bandup.modules.billing.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.modules.billing.api.BillingApi;
import com.bandup.modules.billing.api.dto.FeatureAccess;
import com.bandup.modules.billing.entity.BonusUse;
import com.bandup.modules.billing.entity.FeatureHold;
import com.bandup.modules.billing.entity.Plan;
import com.bandup.modules.billing.entity.PlanFeature;
import com.bandup.modules.billing.entity.Subscription;
import com.bandup.modules.billing.enumType.HoldStatus;
import com.bandup.modules.billing.enumType.SubscriptionStatus;
import com.bandup.modules.billing.exception.BillingError;
import com.bandup.modules.billing.policy.EarnedUsePolicy;
import com.bandup.modules.billing.policy.FreeAiPolicy;
import com.bandup.modules.billing.policy.PlanPolicy;
import com.bandup.modules.billing.repository.BonusUseRepository;
import com.bandup.modules.billing.repository.FeatureHoldRepository;
import com.bandup.modules.billing.repository.FeatureUsageRepository;
import com.bandup.modules.billing.repository.FreeAiClaimRepository;
import com.bandup.modules.billing.repository.FreeAiDayRepository;
import com.bandup.modules.billing.repository.PaymentOrderRepository;
import com.bandup.modules.billing.repository.SubscriptionRepository;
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
import java.util.Collection;
import java.util.Collections;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class BillingApiServiceImpl implements BillingApi {
    SubscriptionService subscriptions;
    SubscriptionRepository paid;
    PaymentOrderRepository orders;
    FeatureHoldRepository holds;
    BonusUseRepository bonuses;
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
                .orElseGet(() -> new FeatureAccess(feature, FeatureAccess.LOCKED, 0, 0, null, 0));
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
        var feature = plan.feature(featureCode);
        var period =
                feature.map(found ->
                        PlanPolicy.period(
                                found.getQuotaPeriod(),
                                current.map(Subscription::getStartsAt).orElse(null),
                                now));
        var start = period.map(PlanPolicy.Period::start).orElse(now);
        if (holds.insertIfAbsent(requestId, userId, featureCode, start, now) == 0) {
            if (!alreadyHeld(requestId, userId, featureCode)) throw new IllegalStateException();
            return;
        }
        var refusal =
                feature.isEmpty()
                        ? Optional.of(new ApiException(BillingError.FEATURE_LOCKED, null))
                        : takeFromPlan(userId, plan, feature.get(), period.get(), now);
        refusal.ifPresent(
                refused -> holds.chargeTo(requestId, takeBonus(userId, featureCode, refused, now)));
    }

    /** Takes nothing when it refuses. */
    private Optional<ApiException> takeFromPlan(
            UUID userId, Plan plan, PlanFeature feature, PlanPolicy.Period period, Instant now) {
        String code = feature.getFeatureCode();
        if (plan.isFree() && !claims.existsById(userId))
            return Optional.of(new ApiException(BillingError.FREE_AI_NOT_CLAIMED, null));
        usages.insertIfAbsent(userId, code, period.start(), now);
        if (usages.take(userId, code, period.start(), feature.getQuota(), now) == 0)
            return Optional.of(
                    new ApiException(
                            BillingError.QUOTA_EXCEEDED,
                            Collections.singletonMap("resetsAt", period.end())));
        if (!plan.isFree() || takeFromToday(code, now)) return Optional.empty();
        usages.giveBack(userId, code, period.start(), now);
        return Optional.of(new ApiException(BillingError.FREE_AI_SOLD_OUT, null));
    }

    /** Throws the refusal of the plan when there is none, or that today is sold out. */
    private UUID takeBonus(UUID userId, String featureCode, ApiException refused, Instant now) {
        boolean soldOut = false;
        for (var bonus : bonuses.findLeft(userId, now)) {
            if (!bonus.getFeatureCode().equals(featureCode)) continue;
            var id = bonus.getId();
            if (soldOut && countsToday(bonus) || bonuses.take(id, now) == 0) continue;
            if (!countsToday(bonus) || takeFromToday(featureCode, now)) return id;
            bonuses.giveBack(id, now);
            soldOut = true;
        }
        throw soldOut ? new ApiException(BillingError.FREE_AI_SOLD_OUT, null) : refused;
    }

    /** What was earned is free AI like that of the plan. Gifts of administrators have no limit. */
    private static boolean countsToday(BonusUse bonus) {
        return bonus.getSource() != null
                && FreeAiPolicy.limitOf(bonus.getFeatureCode()).isPresent();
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

    private boolean takeFromToday(String featureCode, Instant now) {
        var today = LocalDate.ofInstant(now, PlanPolicy.ZONE);
        int limit =
                FreeAiPolicy.limitOf(featureCode)
                        .flatMap(control::amount)
                        .map(BigDecimal::intValueExact)
                        .orElse(0);
        freeDays.insertIfAbsent(today, featureCode);
        return freeDays.take(today, featureCode, limit) == 1;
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
        if (released && hold.getBonusId() != null) bonuses.giveBack(hold.getBonusId(), now);
        else if (released)
            usages.giveBack(hold.getUserId(), hold.getFeatureCode(), hold.getPeriodStart(), now);
    }

    @Override
    @Transactional
    public boolean grant(UUID userId, String feature, int uses, String source) {
        var now = Instant.now();
        return mayEarn(userId, feature, uses, source, now)
                && bonuses.earn(userId, feature, uses, source, now) == 1;
    }

    @Override
    @Transactional(readOnly = true)
    public boolean mayEarn(UUID userId, String feature, String source) {
        return mayEarn(userId, feature, 1, source, Instant.now());
    }

    private boolean mayEarn(UUID userId, String feature, int uses, String source, Instant now) {
        if (bonuses.existsByUserIdAndFeatureCodeAndSource(userId, feature, source)) return false;
        return switch (feature) {
            case SPEAKING_FAST_PASS ->
                    EarnedUsePolicy.mayKeepPasses(bonuses.countEarnedLeft(userId, feature), uses);
            case SPEAKING_TRIAL ->
                    claims.existsById(userId)
                            && subscriptions.current(userId).isEmpty()
                            && EarnedUsePolicy.mayEarnTrial(
                                    source,
                                    bonuses
                                            .countByUserIdAndFeatureCodeAndSourceStartingWithAndCreatedAtGreaterThanEqual(
                                                    userId,
                                                    feature,
                                                    EarnedUsePolicy.STREAK,
                                                    EarnedUsePolicy.monthStart(now)));
            default -> true;
        };
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, String> plans(Collection<UUID> userIds) {
        return running(paid.findByUserIdInAndStatus(userIds, SubscriptionStatus.ACTIVE));
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, String> plans() {
        return running(paid.findByStatus(SubscriptionStatus.ACTIVE));
    }

    private static Map<UUID, String> running(Collection<Subscription> found) {
        var now = Instant.now();
        return found.stream()
                .filter(subscription -> subscription.isRunning(now))
                .collect(
                        Collectors.toMap(
                                Subscription::getUserId,
                                subscription -> subscription.getPlan().getCode()));
    }

    @Override
    @Transactional(readOnly = true)
    public Set<UUID> buyers(Collection<UUID> userIds) {
        return orders.findBuyers(userIds);
    }

    private FeatureHold known(UUID requestId) {
        return holds.findById(requestId)
                .orElseThrow(() -> new IllegalStateException("Unknown request id " + requestId));
    }
}
