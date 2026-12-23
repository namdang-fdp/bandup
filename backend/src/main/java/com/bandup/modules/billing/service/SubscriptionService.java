package com.bandup.modules.billing.service;

import com.bandup.modules.billing.dto.response.MyPlanResponse;
import com.bandup.modules.billing.dto.response.PlanResponse;

import java.util.List;
import java.util.UUID;

public interface SubscriptionService {
    List<PlanResponse> onSale();

    MyPlanResponse mine(UUID userId);
}
