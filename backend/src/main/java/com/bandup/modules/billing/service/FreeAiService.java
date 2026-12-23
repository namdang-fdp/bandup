package com.bandup.modules.billing.service;

import com.bandup.modules.billing.dto.response.MyPlanResponse;

import java.util.UUID;

public interface FreeAiService {
    /** session is the value of the session cookie. */
    MyPlanResponse claim(UUID userId, String session);
}
