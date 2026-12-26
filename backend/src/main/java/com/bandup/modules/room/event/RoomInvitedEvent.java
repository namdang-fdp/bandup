package com.bandup.modules.room.event;

import java.time.Instant;
import java.util.UUID;

/**
 * A friend invited this learner. The room may have closed since, so opening it may still fail.
 *
 * @param inviterName what to show, so nobody has to ask for the inviter
 */
public record RoomInvitedEvent(
        UUID id,
        UUID userId,
        UUID roomId,
        String roomName,
        UUID inviterId,
        String inviterName,
        Instant expiresAt) {}
