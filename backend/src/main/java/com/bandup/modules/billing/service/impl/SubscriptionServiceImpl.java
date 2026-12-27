package com.bandup.modules.billing.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.modules.billing.api.dto.FeatureAccess;
import com.bandup.modules.billing.dto.request.GrantPlanRequest;
import com.bandup.modules.billing.dto.response.MoneyResponse;
import com.bandup.modules.billing.dto.response.MyPlanResponse;
import com.bandup.modules.billing.dto.response.OrderPreviewResponse;
import com.bandup.modules.billing.dto.response.PlanResponse;
import com.bandup.modules.billing.dto.response.UserPlanResponse;
import com.bandup.modules.billing.entity.BonusUse;
import com.bandup.modules.billing.entity.PaymentOrder;
import com.bandup.modules.billing.entity.Plan;
import com.bandup.modules.billing.entity.PlanFeature;
import com.bandup.modules.billing.entity.Subscription;
import com.bandup.modules.billing.enumType.PlanPeriod;
import com.bandup.modules.billing.enumType.SubscriptionSource;
import com.bandup.modules.billing.enumType.SubscriptionStatus;
import com.bandup.modules.billing.mapper.PlanMapper;
import com.bandup.modules.billing.policy.PlanPolicy;
import com.bandup.modules.billing.repository.BonusUseRepository;
import com.bandup.modules.billing.repository.FeatureUsageRepository;
import com.bandup.modules.billing.repository.FreeAiClaimRepository;
import com.bandup.modules.billing.repository.PlanRepository;
import com.bandup.modules.billing.repository.SubscriptionRepository;
import com.bandup.modules.billing.service.SubscriptionService;
import com.bandup.modules.control.api.ControlApi;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.TreeMap;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class SubscriptionServiceImpl implements SubscriptionService {
    PlanRepository plans;
    SubscriptionRepository subscriptions;
    FeatureUsageRepository usages;
    FreeAiClaimRepository claims;
    BonusUseRepository bonuses;
    ControlApi control;
    PlanMapper mapper;

    @Override
    @Transactional(readOnly = true)
    public List<PlanResponse> plans() {
        return plans.findByPeriodOrderByPriceVnd(PlanPeriod.MONTH).stream()
                .map(mapper::toResponse)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<UserPlanResponse> plansOf(Set<UUID> userIds) {
        var now = Instant.now();
        var running =
                subscriptions.findByUserIdInAndStatus(userIds, SubscriptionStatus.ACTIVE).stream()
                        .filter(subscription -> subscription.isRunning(now))
                        .collect(Collectors.toMap(Subscription::getUserId, Function.identity()));
        return userIds.stream()
                .map(id -> {
                    var current = Optional.ofNullable(running.get(id));
                    var plan = plan(current);
                    return new UserPlanResponse(
                            id,
                            plan.getCode(),
                            plan.getName(),
                            current.map(Subscription::getEndsAt).orElse(null));
                })
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public OrderPreviewResponse preview(UUID userId, Plan plan) {
        var now = now();
        var current = current(userId).orElse(null);
        var left = current == null ? Duration.ZERO : Duration.between(now, current.getEndsAt());
        var kept = current == null ? Duration.ZERO : kept(current, plan, now);
        var lost =
                current == null
                        ? List.<OrderPreviewResponse.LostUse>of()
                        : mine(userId).features().stream()
                                .filter(feature -> feature.used() < feature.quota())
                                .map(feature ->
                                        new OrderPreviewResponse.LostUse(
                                                feature.feature(),
                                                feature.quota() - feature.used()))
                                .toList();
        return new OrderPreviewResponse(
                plan.getCode(),
                plan.getName(),
                plan.getPriceVnd(),
                PlanPolicy.addMonth(now).plus(kept),
                left.toDays(),
                kept.toDays(),
                lost);
    }

    @Override
    @Transactional(readOnly = true)
    public MyPlanResponse mine(UUID userId) {
        var now = Instant.now();
        var current = current(userId);
        var plan = plan(current);
        var startsAt = current.map(Subscription::getStartsAt).orElse(null);
        boolean unclaimed = plan.isFree() && !claims.existsById(userId);
        var bonus =
                bonuses.findLeft(userId, now).stream()
                        .collect(
                                Collectors.groupingBy(
                                        BonusUse::getFeatureCode,
                                        TreeMap::new,
                                        Collectors.summingInt(gift ->
                                                gift.getGrantedCount() - gift.getUsedCount())));
        var features = new ArrayList<FeatureAccess>();
        for (var feature : plan.getFeatures()) {
            var left = bonus.remove(feature.getFeatureCode());
            features.add(
                    access(userId, feature, startsAt, now, unclaimed)
                            .withBonus(left == null ? 0 : left));
        }
        // What the plan does not have, but somebody gave.
        bonus.forEach((code, left) ->
                features.add(new FeatureAccess(code, FeatureAccess.AVAILABLE, 0, 0, null, left)));
        return new MyPlanResponse(
                plan.getCode(),
                plan.getName(),
                startsAt,
                current.map(Subscription::getEndsAt).orElse(null),
                features);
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

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void pay(PaymentOrder order) {
        var now = now();
        var plan = order.getPlan();
        var latest = locked(order.getUserId());
        var current = latest.filter(subscription -> subscription.isRunning(now)).orElse(null);
        if (current == null) {
            latest.ifPresent(ended -> close(ended, SubscriptionStatus.EXPIRED));
            start(order.getUserId(), plan, now, PlanPolicy.addMonth(now), order);
        } else if (current.getPlan().isLifetime()) {
            log.warn("Order {} was paid by a lifetime user; refund it", order.getId());
        } else if (plan.getPriceVnd() >= current.getPlan().getPriceVnd()) {
            // A renewal or an upgrade starts over with the full quota and keeps the days left.
            var left = kept(current, plan, now);
            close(current, SubscriptionStatus.CANCELLED);
            start(order.getUserId(), plan, now, PlanPolicy.addMonth(now).plus(left), order);
        } else {
            // Ordered before an upgrade and paid after it. Money that arrived always counts.
            var end = current.getEndsAt();
            var month = Duration.between(end, PlanPolicy.addMonth(end));
            current.setEndsAt(end.plus(worth(order, month, current.getPlan())));
            current.setPaymentOrder(order);
        }
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void refund(PaymentOrder order) {
        var now = now();
        var current =
                locked(order.getUserId())
                        .filter(subscription -> subscription.isRunning(now))
                        .orElse(null);
        if (current == null || current.getPlan().isLifetime()) return;
        var end = current.getEndsAt();
        var before = PlanPolicy.minusMonth(end);
        if (!current.getPlan().getCode().equals(order.getPlan().getCode()))
            before = end.minus(worth(order, Duration.between(before, end), current.getPlan()));
        if (before.isAfter(now)) current.setEndsAt(before);
        else close(current, SubscriptionStatus.CANCELLED);
    }

    /** The time left on a running plan, as time on the one that replaces it. */
    private static Duration kept(Subscription current, Plan next, Instant now) {
        return PlanPolicy.convert(
                Duration.between(now, current.getEndsAt()),
                current.getPlan().getPriceVnd(),
                next.getPriceVnd());
    }

    /** How much of a month on this plan the money of an order buys. */
    private static Duration worth(PaymentOrder order, Duration month, Plan plan) {
        return PlanPolicy.convert(month, order.getAmountVnd(), plan.getPriceVnd());
    }

    @Override
    @Transactional(readOnly = true)
    public List<MoneyResponse.PlanPeople> people() {
        var now = Instant.now();
        var running =
                subscriptions.findByStatus(SubscriptionStatus.ACTIVE).stream()
                        .filter(subscription -> subscription.isRunning(now))
                        .collect(Collectors.groupingBy(found -> found.getPlan().getCode()));
        return plans.findAll().stream()
                .filter(plan -> !plan.isFree())
                .sorted(Comparator.comparing(Plan::getPriceVnd))
                .map(plan -> {
                    var of = running.getOrDefault(plan.getCode(), List.of());
                    long gifts =
                            of.stream()
                                    .filter(found ->
                                            found.getSource() == SubscriptionSource.MANUAL_GRANT)
                                    .count();
                    return new MoneyResponse.PlanPeople(
                            plan.getCode(), plan.getName(), of.size() - gifts, gifts);
                })
                .toList();
    }

    @Override
    @Transactional
    public MyPlanResponse grant(UUID actorId, UUID userId, GrantPlanRequest request) {
        var plan =
                plans.findByCode(request.planCode())
                        .filter(found -> !found.isFree())
                        .filter(found -> found.isLifetime() == (request.endsAt() == null))
                        .orElseThrow(() -> new ApiException(CommonError.INVALID_REQUEST, null));
        var endsAt =
                request.endsAt() == null ? null : request.endsAt().truncatedTo(ChronoUnit.MICROS);
        var current = locked(userId).orElse(null);
        boolean same =
                current != null
                        && current.getPlan().getCode().equals(plan.getCode())
                        && Objects.equals(current.getEndsAt(), endsAt);
        if (!same) {
            if (current != null) close(current, SubscriptionStatus.CANCELLED);
            start(userId, plan, now(), endsAt, null);
            log.info("User {} granted {} to user {}", actorId, plan.getCode(), userId);
            control.record(
                    actorId,
                    "PLAN_GRANTED",
                    userId,
                    plan.getCode() + (endsAt == null ? "" : " → " + endsAt));
        }
        return mine(userId);
    }

    @Override
    @Transactional
    public MyPlanResponse revoke(UUID actorId, UUID userId) {
        locked(userId)
                .ifPresent(current -> {
                    close(current, SubscriptionStatus.CANCELLED);
                    log.info(
                            "User {} took {} from user {}",
                            actorId,
                            current.getPlan().getCode(),
                            userId);
                    control.record(actorId, "PLAN_REVOKED", userId, current.getPlan().getCode());
                });
        return mine(userId);
    }

    private Optional<Subscription> locked(UUID userId) {
        return subscriptions.findLockedByUserIdAndStatus(userId, SubscriptionStatus.ACTIVE);
    }

    private void close(Subscription subscription, SubscriptionStatus status) {
        subscription.setStatus(status);
        // Written before the next row is inserted: only one may be ACTIVE.
        subscriptions.saveAndFlush(subscription);
    }

    /** Without an order it is a gift of an administrator. */
    private void start(
            UUID userId, Plan plan, Instant startsAt, Instant endsAt, PaymentOrder order) {
        var subscription = new Subscription();
        subscription.setUserId(userId);
        subscription.setPlan(plan);
        subscription.setPaymentOrder(order);
        subscription.setSource(
                order == null ? SubscriptionSource.MANUAL_GRANT : SubscriptionSource.PAYMENT);
        subscription.setStartsAt(startsAt);
        subscription.setEndsAt(endsAt);
        subscriptions.save(subscription);
    }

    /** As precise as Postgres, because a start is also the key of a usage row. */
    private static Instant now() {
        return Instant.now().truncatedTo(ChronoUnit.MICROS);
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
                feature.getFeatureCode(), status, feature.getQuota(), used, period.end(), 0);
    }
}
