package com.bandup.modules.billing.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.payment.PayOsAdapter;
import com.bandup.infrastructure.payment.PayOsUnavailableException;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.modules.billing.dto.response.AdminOrderResponse;
import com.bandup.modules.billing.dto.response.MoneyResponse;
import com.bandup.modules.billing.dto.response.OrderPreviewResponse;
import com.bandup.modules.billing.dto.response.OrderResponse;
import com.bandup.modules.billing.dto.response.RefundCheckResponse;
import com.bandup.modules.billing.entity.PaymentOrder;
import com.bandup.modules.billing.entity.Plan;
import com.bandup.modules.billing.entity.Subscription;
import com.bandup.modules.billing.enumType.OrderStatus;
import com.bandup.modules.billing.enumType.PaymentProblem;
import com.bandup.modules.billing.event.PaymentProblemEvent;
import com.bandup.modules.billing.exception.BillingError;
import com.bandup.modules.billing.mapper.OrderMapper;
import com.bandup.modules.billing.policy.PlanPolicy;
import com.bandup.modules.billing.repository.FeatureHoldRepository;
import com.bandup.modules.billing.repository.PaymentOrderRepository;
import com.bandup.modules.billing.repository.PlanRepository;
import com.bandup.modules.billing.service.OrderService;
import com.bandup.modules.billing.service.SubscriptionService;
import com.bandup.modules.control.api.ControlApi;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.TreeMap;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;

@Slf4j
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class OrderServiceImpl implements OrderService {
    private static final int MOST_DAYS = 400;
    private static final RateLimit LIMIT = new RateLimit("billing-order", 5, 30);
    private static final RateLimit CHECK_LIMIT = new RateLimit("billing-order-check", 10, 500);
    private static final Duration GRACE = Duration.ofMinutes(5);
    private static final int REFUND_DAYS = 7;
    private static final Duration TIME_TO_PAY = Duration.ofMinutes(15);

    /** The largest number that JavaScript, and so payOS, keeps exact. */
    private static final long MAX_ORDER_CODE = (1L << 53) - 1;

    PaymentOrderRepository orders;
    PlanRepository plans;
    FeatureHoldRepository holds;
    ControlApi control;
    ApplicationEventPublisher events;
    SubscriptionService subscriptions;
    PayOsAdapter payOs;
    RateLimiter limiter;
    OrderMapper mapper;
    TransactionTemplate transaction;

    // Not @Transactional: the HTTP call must not hold a DB connection. The order is saved first, so
    // a payment can never arrive for an order we do not know.
    @Override
    public OrderResponse create(UUID userId, String planCode) {
        var plan = buyable(userId, planCode);
        var open =
                orders
                        .findFirstByUserIdAndPlanIdAndAmountVndAndStatusAndCheckoutUrlNotNullAndExpiresAtAfterOrderByIdDesc(
                                userId,
                                plan.getId(),
                                plan.getPriceVnd(),
                                OrderStatus.PENDING,
                                Instant.now());
        if (open.isPresent()) return mapper.toResponse(open.get());
        limiter.check(LIMIT, userId);

        var draft = new PaymentOrder();
        draft.setUserId(userId);
        draft.setPlan(plan);
        draft.setOrderCode(ThreadLocalRandom.current().nextLong(1, MAX_ORDER_CODE + 1));
        draft.setAmountVnd(plan.getPriceVnd());
        draft.setExpiresAt(Instant.now().plus(TIME_TO_PAY));
        var order = orders.save(draft);
        String url;
        try {
            url =
                    payOs.createLink(
                            order.getOrderCode(),
                            order.getAmountVnd(),
                            order.getExpiresAt(),
                            "/account/plan/orders/" + order.getId());
        } catch (PayOsUnavailableException e) {
            log.warn("No payment link for order {}: {}", order.getId(), e.getMessage());
            close(order.getId(), OrderStatus.FAILED);
            throw new ApiException(BillingError.PAYMENT_UNAVAILABLE, null);
        }
        transaction.executeWithoutResult(
                status -> orders.findLockedById(order.getId()).orElseThrow().setCheckoutUrl(url));
        return get(userId, order.getId());
    }

    @Override
    public OrderPreviewResponse preview(UUID userId, String planCode) {
        return subscriptions.preview(userId, buyable(userId, planCode));
    }

    private Plan buyable(UUID userId, String planCode) {
        if (!payOs.configured()) throw new ApiException(BillingError.PAYMENT_UNAVAILABLE, null);
        var plan =
                plans.findByCode(planCode)
                        .filter(found -> !found.isLifetime())
                        .orElseThrow(() -> new ApiException(BillingError.PLAN_NOT_FOR_SALE, null));
        subscriptions
                .current(userId)
                .map(Subscription::getPlan)
                .ifPresent(current -> {
                    if (current.isLifetime())
                        throw new ApiException(BillingError.PLAN_NOT_NEEDED, null);
                    if (current.getPriceVnd() > plan.getPriceVnd())
                        throw new ApiException(BillingError.PLAN_DOWNGRADE, null);
                });
        return plan;
    }

    // Not @Transactional either, for the same reason.
    @Override
    public OrderResponse check(UUID userId, UUID orderId) {
        var order =
                orders.findByIdAndUserId(orderId, userId)
                        .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
        if (order.getStatus() == OrderStatus.PENDING && payOs.configured()) {
            limiter.check(CHECK_LIMIT, userId);
            try {
                reconcile(order);
            } catch (PayOsUnavailableException e) {
                log.warn("Order {} was not checked: {}", orderId, e.getMessage());
            }
        }
        return get(userId, orderId);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<OrderResponse> list(UUID userId, int page, int size) {
        return orders.findByUserIdOrderByIdDesc(userId, PageRequest.of(page, size))
                .map(mapper::toResponse);
    }

    @Override
    @Transactional(readOnly = true)
    public OrderResponse get(UUID userId, UUID orderId) {
        return orders.findByIdAndUserId(orderId, userId)
                .map(mapper::toResponse)
                .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
    }

    @Override
    @Transactional(readOnly = true)
    public Page<AdminOrderResponse> listAll(
            OrderStatus status, Long orderCode, int page, int size) {
        return orders.search(status, orderCode, PageRequest.of(page, size))
                .map(mapper::toAdminResponse);
    }

    @Override
    @Transactional(readOnly = true)
    public RefundCheckResponse refundCheck(UUID orderId) {
        var order =
                orders.findById(orderId)
                        .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
        if (order.getStatus() != OrderStatus.PAID)
            throw new ApiException(BillingError.ORDER_NOT_PAID, null);
        long days = PlanPolicy.daysBetween(order.getPaidAt(), Instant.now());
        long uses = holds.countUsedSince(order.getUserId(), order.getPaidAt());
        return new RefundCheckResponse(days, uses, days <= REFUND_DAYS && uses == 0);
    }

    @Override
    @Transactional
    public AdminOrderResponse refund(UUID actorId, UUID orderId) {
        var order =
                orders.findLockedById(orderId)
                        .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
        if (order.getStatus() == OrderStatus.PAID) {
            order.setStatus(OrderStatus.REFUNDED);
            order.setRefundedAt(Instant.now());
            subscriptions.refund(order);
            log.info("User {} recorded a refund of order {}", actorId, orderId);
            control.record(actorId, "ORDER_REFUNDED", order.getUserId(), "" + order.getOrderCode());
        } else if (order.getStatus() != OrderStatus.REFUNDED) {
            throw new ApiException(BillingError.ORDER_NOT_PAID, null);
        }
        return mapper.toAdminResponse(order);
    }

    @Override
    public void settle(UUID orderId) {
        try {
            transaction.executeWithoutResult(status -> settleOnce(orderId));
        } catch (DataIntegrityViolationException e) {
            // Another order of this buyer started a plan at the same moment. It is committed now,
            // so this one adds its time to it.
            transaction.executeWithoutResult(status -> settleOnce(orderId));
        }
    }

    private void settleOnce(UUID orderId) {
        var order = orders.findLockedById(orderId).orElseThrow();
        if (order.getStatus() == OrderStatus.PAID || order.getStatus() == OrderStatus.REFUNDED)
            return;
        order.setStatus(OrderStatus.PAID);
        order.setPaidAt(Instant.now());
        order.setProblem(null);
        if (order.isBuyerErased()) {
            // The money arrived, but there is nobody left to give a plan to.
            log.error("Order {} was paid after its account was deleted; pay it back", orderId);
            order.setProblem(PaymentProblem.BUYER_ERASED);
            events.publishEvent(new PaymentProblemEvent(orderId, order.getOrderCode()));
            return;
        }
        subscriptions.pay(order);
        log.info("Order {} was paid", orderId);
    }

    @Override
    public void reconcile(PaymentOrder order) {
        var link = payOs.find(order.getOrderCode());
        switch (link.status()) {
            case PAID -> {
                if (link.amountPaid() >= order.getAmountVnd()) settle(order.getId());
                else {
                    log.error("Order {} was paid in part; check by hand", order.getId());
                    flag(order.getId(), PaymentProblem.PAID_IN_PART);
                }
            }
            case CANCELLED -> close(order.getId(), OrderStatus.CANCELLED);
            case EXPIRED -> close(order.getId(), OrderStatus.EXPIRED);
            case FAILED -> close(order.getId(), OrderStatus.FAILED);
            case OPEN, UNKNOWN -> {
                if (order.getExpiresAt().plus(GRACE).isBefore(Instant.now()))
                    close(order.getId(), OrderStatus.EXPIRED);
            }
        }
    }

    @Override
    public void flag(UUID orderId, PaymentProblem problem) {
        transaction.executeWithoutResult(tx -> {
            var order = orders.findLockedById(orderId).orElseThrow();
            // Two payments of a paid order also need a look, but there the time was given.
            if (order.getProblem() != null || order.getStatus() == OrderStatus.REFUNDED) return;
            order.setProblem(problem);
            events.publishEvent(new PaymentProblemEvent(orderId, order.getOrderCode()));
        });
    }

    @Override
    public AdminOrderResponse recheck(UUID actorId, UUID orderId) {
        var order =
                orders.findById(orderId)
                        .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
        if (!payOs.configured()) throw new ApiException(BillingError.PAYMENT_UNAVAILABLE, null);
        limiter.check(CHECK_LIMIT, actorId);
        if (order.getStatus() != OrderStatus.PAID && order.getStatus() != OrderStatus.REFUNDED) {
            try {
                reconcile(order);
            } catch (PayOsUnavailableException e) {
                log.warn("Order {} was not checked: {}", orderId, e.getMessage());
                throw new ApiException(BillingError.PAYMENT_UNAVAILABLE, null);
            }
        }
        control.record(actorId, "ORDER_CHECKED", order.getUserId(), "" + order.getOrderCode());
        return transaction.execute(
                tx -> mapper.toAdminResponse(orders.findById(orderId).orElseThrow()));
    }

    @Override
    @Transactional(readOnly = true)
    public MoneyResponse money(LocalDate from, LocalDate to) {
        if (to.isBefore(from) || from.plusDays(MOST_DAYS).isBefore(to))
            throw new ApiException(CommonError.INVALID_REQUEST, null);
        var start = from.atStartOfDay(PlanPolicy.ZONE).toInstant();
        var end = to.plusDays(1).atStartOfDay(PlanPolicy.ZONE).toInstant();
        var paid = new TreeMap<LocalDate, Long>();
        var count = new TreeMap<LocalDate, Integer>();
        // shortcut: every order of the time in memory, sum in the database after some 10,000.
        for (var order : orders.findByPaidAtGreaterThanEqualAndPaidAtLessThan(start, end)) {
            var day = LocalDate.ofInstant(order.getPaidAt(), PlanPolicy.ZONE);
            paid.merge(day, order.getAmountVnd(), Long::sum);
            count.merge(day, 1, Integer::sum);
        }
        var refunded = new TreeMap<LocalDate, Long>();
        for (var order : orders.findByRefundedAtGreaterThanEqualAndRefundedAtLessThan(start, end))
            refunded.merge(
                    LocalDate.ofInstant(order.getRefundedAt(), PlanPolicy.ZONE),
                    order.getAmountVnd(),
                    Long::sum);
        return new MoneyResponse(
                from.datesUntil(to.plusDays(1))
                        .map(day ->
                                new MoneyResponse.MoneyDay(
                                        day,
                                        paid.getOrDefault(day, 0L),
                                        refunded.getOrDefault(day, 0L),
                                        count.getOrDefault(day, 0)))
                        .toList(),
                subscriptions.people(),
                orders.countByProblemNotNull());
    }

    @Override
    public void close(UUID orderId, OrderStatus status) {
        transaction.executeWithoutResult(tx -> {
            var order = orders.findLockedById(orderId).orElseThrow();
            if (order.getStatus() == OrderStatus.PENDING) order.setStatus(status);
        });
    }
}
