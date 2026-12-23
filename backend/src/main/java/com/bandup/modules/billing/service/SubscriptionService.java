package com.bandup.modules.billing.service;

import com.bandup.modules.billing.dto.response.MyPlanResponse;
import com.bandup.modules.billing.dto.response.PlanResponse;
import com.bandup.modules.billing.entity.Plan;
import com.bandup.modules.billing.entity.Subscription;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SubscriptionService {
    List<PlanResponse> onSale();

    MyPlanResponse mine(UUID userId);

    /** Empty on the free plan, also when a paid plan has just ended. */
    Optional<Subscription> current(UUID userId);

    /** The plan of a subscription, or the free plan. */
    Plan plan(Optional<Subscription> current);
}
