package com.bandup.modules.billing.service;

import com.bandup.modules.billing.dto.response.AdminOrderResponse;
import com.bandup.modules.billing.dto.response.OrderPreviewResponse;
import com.bandup.modules.billing.dto.response.OrderResponse;
import com.bandup.modules.billing.dto.response.RefundCheckResponse;
import com.bandup.modules.billing.entity.PaymentOrder;
import com.bandup.modules.billing.enumType.OrderStatus;

import org.springframework.data.domain.Page;

import java.util.UUID;

public interface OrderService {
    /**
     * @param unlisted also monthly plans that are not on sale, for an administrator who tries the
     *     payment
     */
    OrderResponse create(UUID userId, String planCode, boolean unlisted);

    /** What the order would do. Refuses whatever {@link #create} refuses. */
    OrderPreviewResponse preview(UUID userId, String planCode, boolean unlisted);

    /** Asks payOS about an open order now. Without an answer the order stays as it is. */
    OrderResponse check(UUID userId, UUID orderId);

    Page<OrderResponse> list(UUID userId, int page, int size);

    OrderResponse get(UUID userId, UUID orderId);

    /** Orders of all users. A null filter matches everything. */
    Page<AdminOrderResponse> listAll(OrderStatus status, Long orderCode, int page, int size);

    /** Whether the refund policy covers a paid order. */
    RefundCheckResponse refundCheck(UUID orderId);

    /** Records money that was already sent back by hand, and takes its time off the plan. */
    AdminOrderResponse refund(UUID actorId, UUID orderId);

    /**
     * The money for this order arrived: marks it PAID and grants the plan, once. Also after the
     * order was closed, but not after a refund.
     */
    void settle(UUID orderId);

    /** Brings an open order in line with what payOS says about it. */
    void reconcile(PaymentOrder order);

    /** Ends an order that was not paid. Does nothing unless it is still PENDING. */
    void close(UUID orderId, OrderStatus status);
}
