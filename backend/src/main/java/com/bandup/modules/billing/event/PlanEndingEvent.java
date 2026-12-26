package com.bandup.modules.billing.event;

import java.time.Instant;
import java.util.UUID;

/**
 * A plan ends soon and was not renewed when this was published. It can arrive twice or late.
 *
 * @param noticeId the same in every copy of this event
 * @param lastDay less than 24 hours were left; otherwise less than three days
 */
public record PlanEndingEvent(
        UUID noticeId, UUID userId, String planName, Instant endsAt, boolean lastDay) {}
