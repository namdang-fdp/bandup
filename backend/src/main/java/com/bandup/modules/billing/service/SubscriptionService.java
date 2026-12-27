package com.bandup.modules.billing.service;

import com.bandup.modules.billing.dto.request.GrantPlanRequest;
import com.bandup.modules.billing.dto.response.MoneyResponse;
import com.bandup.modules.billing.dto.response.MyPlanResponse;
import com.bandup.modules.billing.dto.response.OrderPreviewResponse;
import com.bandup.modules.billing.dto.response.PlanResponse;
import com.bandup.modules.billing.dto.response.UserPlanResponse;
import com.bandup.modules.billing.entity.PaymentOrder;
import com.bandup.modules.billing.entity.Plan;
import com.bandup.modules.billing.entity.Subscription;

import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

public interface SubscriptionService {
    /** The monthly plans, which anyone can buy. Cheapest first. */
    List<PlanResponse> plans();

    /** The plan of each user, FREE included. */
    List<UserPlanResponse> plansOf(Set<UUID> userIds);

    /** What paying for this plan now would do. Changes nothing. */
    OrderPreviewResponse preview(UUID userId, Plan plan);

    MyPlanResponse mine(UUID userId);

    /** Empty on the free plan, also when a paid plan has just ended. */
    Optional<Subscription> current(UUID userId);

    /** The plan of a subscription, or the free plan. */
    Plan plan(Optional<Subscription> current);

    /** Turns a paid order into time. Runs in the transaction that marks the order as paid. */
    void pay(PaymentOrder order);

    /** Takes the time of a refunded order away again. Runs in the transaction of the refund. */
    void refund(PaymentOrder order);

    /** How many people have each paid plan now. */
    List<MoneyResponse.PlanPeople> people();

    MyPlanResponse grant(UUID actorId, UUID userId, GrantPlanRequest request);

    MyPlanResponse revoke(UUID actorId, UUID userId);
}
