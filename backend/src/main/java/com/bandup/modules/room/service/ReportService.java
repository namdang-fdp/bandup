package com.bandup.modules.room.service;

import com.bandup.modules.room.dto.request.ReportRequest;

import java.time.Instant;
import java.util.UUID;

public interface ReportService {
    /**
     * Whoever reports a person no longer gets their picture and voice, and a reported message
     * disappears for them. The same report twice counts once.
     */
    void report(UUID actorId, UUID roomId, ReportRequest request);

    /** Forgets who reported and what was said, some time after a report was handled. */
    void keep(Instant now);
}
