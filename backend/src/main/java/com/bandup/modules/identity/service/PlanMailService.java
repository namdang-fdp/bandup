package com.bandup.modules.identity.service;

import java.time.Instant;
import java.util.UUID;

public interface PlanMailService {
    /** Writes the mail down, once per notice. Committed on return, so a job can find it. */
    void record(UUID noticeId, UUID userId, String planName, Instant endsAt, boolean lastDay);
}
