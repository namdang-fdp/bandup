package com.bandup.modules.monitor.service;

import com.bandup.modules.monitor.dto.response.PulseResponse;

import java.util.UUID;

public interface PulseService {
    /** Notes that this person has the page open, and says what is open to them. */
    PulseResponse pulse(UUID userId, String page, boolean manager);
}
