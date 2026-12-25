package com.bandup.modules.billing.job;

import com.bandup.infrastructure.payment.PayOsAdapter;
import com.bandup.modules.billing.enumType.OrderStatus;
import com.bandup.modules.billing.repository.PaymentOrderRepository;
import com.bandup.modules.billing.service.OrderService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.jobrunr.jobs.annotations.Job;
import org.jobrunr.jobs.annotations.Recurring;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;

/** Asks payOS about open orders, because it does not promise to repeat a lost webhook. */
@Slf4j
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class OrderReconcileJob {
    private static final Duration MIN_AGE = Duration.ofMinutes(1);
    private static final Limit BATCH = Limit.of(50);

    PaymentOrderRepository orders;
    OrderService orderService;
    PayOsAdapter payOs;

    @Recurring(
            id = "billing.reconcile-orders",
            interval = "${bandup.billing.reconcile-interval:PT1M}")
    @Job(name = "Reconcile open payment orders")
    public void reconcile() {
        if (!payOs.configured()) return;
        var before = Instant.now().minus(MIN_AGE);
        for (var order :
                orders.findByStatusAndCreatedAtBeforeOrderByCreatedAt(
                        OrderStatus.PENDING, before, BATCH)) {
            try {
                orderService.reconcile(order);
            } catch (RuntimeException e) {
                // The next run asks again. The type only: a message could quote data.
                log.warn(
                        "Order {} was not reconciled: {}",
                        order.getId(),
                        e.getClass().getSimpleName());
            }
        }
    }
}
