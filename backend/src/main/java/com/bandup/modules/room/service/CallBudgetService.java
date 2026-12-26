package com.bandup.modules.room.service;

import com.bandup.modules.room.dto.response.CallBudgetResponse;
import com.bandup.modules.room.enumType.CallMode;

import java.time.Instant;
import java.util.UUID;

/** Counts what calls cost and keeps them below the caps. */
public interface CallBudgetService {
    CallMode mode(Instant now);

    /** For administrators. */
    CallBudgetResponse budget(Instant now);

    /** What this person may still send or watch today. */
    int minutesLeft(UUID userId, Instant now);

    /** Adds the time since the last round, then stops what is above a cap. */
    void meter(Instant now);

    /** Asks the provider what it counted, if it can be asked. */
    void measure(Instant now);

    /** Cameras go back to the small picture where people study. */
    void soften();

    void keep(Instant now);
}
