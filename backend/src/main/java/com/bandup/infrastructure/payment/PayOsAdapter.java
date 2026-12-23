package com.bandup.infrastructure.payment;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.Optional;
import java.util.function.Supplier;

import vn.payos.PayOS;
import vn.payos.core.ClientOptions;
import vn.payos.exception.APIException;
import vn.payos.model.v2.paymentRequests.CreatePaymentLinkRequest;

/** The payOS SDK behind our own types. */
@Component
@EnableConfigurationProperties(PayOsProperties.class)
public class PayOsAdapter {
    /** payOS allows 9 characters when the bank account was not linked through them. */
    private static final String DESCRIPTION = "BANDUP";

    private static final String UNKNOWN_ORDER = "101";

    public enum LinkStatus {
        OPEN,
        PAID,
        CANCELLED,
        EXPIRED,
        FAILED,
        /** payOS never got this order. */
        UNKNOWN
    }

    public record LinkState(LinkStatus status, long amountPaid) {}

    /** The signed part of a webhook without the payer's name and bank account. */
    public record Notice(
            long orderCode,
            long amount,
            String currency,
            String code,
            String reference,
            String paymentLinkId,
            String transactionDateTime) {}

    /** Null without keys. */
    private final PayOS payOs;

    private final String appUrl;

    PayOsAdapter(PayOsProperties properties) {
        appUrl = properties.appUrl();
        payOs =
                properties.complete()
                        ? new PayOS(
                                ClientOptions.builder()
                                        .clientId(properties.clientId())
                                        .apiKey(properties.apiKey())
                                        .checksumKey(properties.checksumKey())
                                        .baseURL(properties.baseUrl())
                                        // The defaults keep a buyer waiting for minutes.
                                        .timeoutMs(5_000)
                                        .maxRetries(0)
                                        .build())
                        : null;
    }

    public boolean configured() {
        return payOs != null;
    }

    /** Returns the page where the buyer pays. They come back to returnPath on our site. */
    public String createLink(long orderCode, long amount, Instant expiresAt, String returnPath) {
        String returnUrl = appUrl + returnPath;
        return call(() ->
                payOs.paymentRequests()
                        .create(
                                CreatePaymentLinkRequest.builder()
                                        .orderCode(orderCode)
                                        .amount(amount)
                                        .description(DESCRIPTION)
                                        .returnUrl(returnUrl)
                                        .cancelUrl(returnUrl)
                                        .expiredAt(expiresAt.getEpochSecond())
                                        .build())
                        .getCheckoutUrl());
    }

    public LinkState find(long orderCode) {
        return call(() -> {
            try {
                var link = payOs.paymentRequests().get(orderCode);
                var status =
                        switch (link.getStatus()) {
                            case PAID -> LinkStatus.PAID;
                            case CANCELLED -> LinkStatus.CANCELLED;
                            case EXPIRED -> LinkStatus.EXPIRED;
                            case FAILED -> LinkStatus.FAILED;
                            case PENDING, PROCESSING, UNDERPAID -> LinkStatus.OPEN;
                        };
                return new LinkState(status, link.getAmountPaid());
            } catch (APIException e) {
                if (!e.getErrorCode().filter(UNKNOWN_ORDER::equals).isPresent()) throw e;
                return new LinkState(LinkStatus.UNKNOWN, 0);
            }
        });
    }

    /** Empty unless payOS signed exactly this body with our key. */
    public Optional<Notice> verify(String body) {
        if (payOs == null) return Optional.empty();
        try {
            // The raw text, so fields this SDK does not know yet are part of the check.
            var data = payOs.webhooks().verify(body);
            return Optional.of(
                    new Notice(
                            data.getOrderCode(),
                            data.getAmount(),
                            data.getCurrency(),
                            data.getCode(),
                            data.getReference(),
                            data.getPaymentLinkId(),
                            data.getTransactionDateTime()));
        } catch (RuntimeException e) {
            // Broken JSON and missing fields throw other types than a wrong signature.
            return Optional.empty();
        }
    }

    private <T> T call(Supplier<T> request) {
        if (payOs == null) throw new PayOsUnavailableException("No payOS keys");
        try {
            return request.get();
        } catch (RuntimeException e) {
            String code = e instanceof APIException api ? api.getErrorCode().orElse("") : "";
            throw new PayOsUnavailableException(e.getClass().getSimpleName() + " " + code);
        }
    }
}
