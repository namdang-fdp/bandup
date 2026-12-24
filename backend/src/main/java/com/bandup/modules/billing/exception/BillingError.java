package com.bandup.modules.billing.exception;

import com.bandup.common.exception.ErrorCode;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;

@RequiredArgsConstructor
public enum BillingError implements ErrorCode {
    PLAN_NOT_FOR_SALE(HttpStatus.CONFLICT, "This plan is not on sale"),
    PLAN_NOT_NEEDED(HttpStatus.CONFLICT, "The current plan never ends"),
    PLAN_DOWNGRADE(HttpStatus.CONFLICT, "A better plan is still running"),
    PAYMENT_UNAVAILABLE(HttpStatus.SERVICE_UNAVAILABLE, "Payment unavailable"),
    INVALID_SIGNATURE(HttpStatus.BAD_REQUEST, "Invalid signature"),
    ORDER_NOT_PAID(HttpStatus.CONFLICT, "Only a paid order can be refunded"),
    FEATURE_LOCKED(HttpStatus.FORBIDDEN, "The current plan does not include this feature"),
    QUOTA_EXCEEDED(HttpStatus.CONFLICT, "No uses left in this period"),
    GOOGLE_REQUIRED(HttpStatus.CONFLICT, "Link a Google account first"),
    FREE_AI_TAKEN(HttpStatus.CONFLICT, "This Google account already received the free AI uses"),
    FREE_AI_NOT_CLAIMED(HttpStatus.FORBIDDEN, "Claim the free AI uses first"),
    FREE_AI_SOLD_OUT(HttpStatus.CONFLICT, "Today's free AI uses are gone; try again tomorrow");

    private final HttpStatus status;
    private final String message;

    public HttpStatus status() {
        return status;
    }

    public String message() {
        return message;
    }
}
