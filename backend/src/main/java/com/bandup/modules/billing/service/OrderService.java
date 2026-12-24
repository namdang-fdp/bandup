package com.bandup.modules.billing.service;

import com.bandup.modules.billing.dto.response.AdminOrderResponse;
import com.bandup.modules.billing.dto.response.OrderResponse;
import com.bandup.modules.billing.enumType.OrderStatus;

import org.springframework.data.domain.Page;

import java.util.UUID;

public interface OrderService {
    OrderResponse create(UUID userId, String planCode);

    Page<OrderResponse> list(UUID userId, int page, int size);

    OrderResponse get(UUID userId, UUID orderId);

    /** Orders of all users. A null status matches everything. */
    Page<AdminOrderResponse> listAll(OrderStatus status, int page, int size);

    /** Records money that was already sent back by hand, and takes its time off the plan. */
    AdminOrderResponse refund(UUID actorId, UUID orderId);

    /**
     * The money for this order arrived: marks it PAID and grants the plan, once. Also after the
     * order was closed, but not after a refund.
     */
    void settle(UUID orderId);

    /** Ends an order that was not paid. Does nothing unless it is still PENDING. */
    void close(UUID orderId, OrderStatus status);
}
