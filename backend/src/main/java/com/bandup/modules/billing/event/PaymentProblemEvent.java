package com.bandup.modules.billing.event;

import java.util.UUID;

/** Money arrived that does not fit an order, so somebody has to look. It can arrive twice. */
public record PaymentProblemEvent(UUID orderId, long orderCode) {}
