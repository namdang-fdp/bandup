package com.bandup.modules.engagement.service;

import java.time.Instant;

public interface ReminderService {
    /** Makes the reminders that are due. Running it again makes no second one for the same day. */
    void prepare(Instant now);

    /** Sends what waits. What fails waits for the next run, until it is too late for it. */
    void send(Instant now);
}
