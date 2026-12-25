package com.bandup.modules.engagement.service;

import com.bandup.modules.engagement.dto.request.UpdateHabitRequest;
import com.bandup.modules.engagement.dto.response.HabitResponse;

import java.util.UUID;

public interface HabitService {
    HabitResponse get(UUID userId);

    HabitResponse update(UUID userId, UpdateHabitRequest request);

    /** Does nothing for an unknown token, and does not tell. */
    void unsubscribe(String token);
}
