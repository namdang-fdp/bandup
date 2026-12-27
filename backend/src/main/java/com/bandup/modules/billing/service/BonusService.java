package com.bandup.modules.billing.service;

import com.bandup.modules.billing.dto.request.GiveUsesRequest;
import com.bandup.modules.billing.dto.response.GivenUsesResponse;

import java.util.List;
import java.util.UUID;

/** Uses on top of the plan. BillingApi takes them. */
public interface BonusService {
    List<GivenUsesResponse> of(UUID userId);

    List<GivenUsesResponse> give(UUID actorId, UUID userId, GiveUsesRequest request);

    /** Takes back what is not used yet. */
    List<GivenUsesResponse> withdraw(UUID actorId, UUID userId, UUID bonusId);
}
