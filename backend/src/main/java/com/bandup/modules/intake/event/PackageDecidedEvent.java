package com.bandup.modules.intake.event;

import java.time.Instant;
import java.util.UUID;

/**
 * A reviewer is done with many items of one package. Its items send no news of their own. Senders
 * must not learn who reviewed them, so nothing here says it.
 *
 * @param id the action, the same in every copy of this event
 * @param decision PUBLISH, RETURN or RETRACT
 * @param count how many items it changed, at least one
 * @param note why, except for PUBLISH
 * @param bySender the sender did it to a package of their own
 */
public record PackageDecidedEvent(
        UUID id,
        UUID packageId,
        UUID senderId,
        String title,
        String decision,
        int count,
        String note,
        boolean bySender,
        Instant decidedAt) {}
