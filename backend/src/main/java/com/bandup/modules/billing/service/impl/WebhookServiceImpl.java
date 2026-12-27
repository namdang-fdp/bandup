package com.bandup.modules.billing.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.infrastructure.payment.PayOsAdapter;
import com.bandup.modules.billing.entity.PaymentWebhookEvent.Payload;
import com.bandup.modules.billing.enumType.PaymentProblem;
import com.bandup.modules.billing.exception.BillingError;
import com.bandup.modules.billing.repository.PaymentOrderRepository;
import com.bandup.modules.billing.repository.PaymentWebhookEventRepository;
import com.bandup.modules.billing.service.OrderService;
import com.bandup.modules.billing.service.WebhookService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.springframework.stereotype.Service;

import java.time.Instant;

@Slf4j
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class WebhookServiceImpl implements WebhookService {
    private static final String SUCCESS = "00";

    PayOsAdapter payOs;
    PaymentOrderRepository orders;
    PaymentWebhookEventRepository events;
    OrderService orderService;

    @Override
    public void receive(String body) {
        var notice =
                payOs.verify(body)
                        .orElseThrow(() -> {
                            log.warn("Rejected a payment webhook with a wrong signature");
                            return new ApiException(BillingError.INVALID_SIGNATURE, null);
                        });
        var order = orders.findByOrderCode(notice.orderCode()).orElse(null);
        String eventId = notice.paymentLinkId() + ":" + notice.reference();
        // Kept on its own, so the notice survives when granting the plan fails.
        events.insertIfAbsent(
                order,
                eventId,
                new Payload(
                        notice.orderCode(),
                        notice.amount(),
                        notice.currency(),
                        notice.code(),
                        notice.reference(),
                        notice.transactionDateTime()),
                Instant.now());
        if (order == null) {
            log.warn("Payment webhook for the unknown order code {}", notice.orderCode());
            return;
        }
        if (!SUCCESS.equals(notice.code())
                || notice.amount() != order.getAmountVnd()
                || !"VND".equals(notice.currency())) {
            log.error("Payment for order {} does not match it; check by hand", order.getId());
            if (SUCCESS.equals(notice.code()))
                orderService.flag(order.getId(), PaymentProblem.MISMATCH);
            return;
        }
        orderService.settle(order.getId());
        events.markProcessed(eventId, Instant.now());
    }
}
