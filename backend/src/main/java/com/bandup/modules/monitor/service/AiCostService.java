package com.bandup.modules.monitor.service;

import com.bandup.modules.monitor.dto.response.AiUsageResponse;
import com.bandup.modules.monitor.dto.response.AiUserResponse;
import com.bandup.modules.monitor.dto.response.FreeTierResponse;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** What AI costs. Never what somebody wrote or said to it. */
public interface AiCostService {
    /**
     * @param userId null for everybody
     */
    List<AiUsageResponse> usage(LocalDate from, LocalDate to, UUID userId);

    List<AiUserResponse> users(LocalDate from, LocalDate to);

    FreeTierResponse freeTier();
}
