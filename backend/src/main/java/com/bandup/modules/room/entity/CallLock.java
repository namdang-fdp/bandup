package com.bandup.modules.room.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

/**
 * A learner an administrator keeps out of calls. Set by the reports of others, it only takes away
 * the microphone and the chat of the alley.
 */
@Entity
@Table(schema = "room", name = "call_lock")
@Getter
@AllArgsConstructor
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class CallLock {
    @Id private UUID userId;

    /** Null when reports did it. */
    private UUID lockedBy;

    private Instant createdAt;

    public boolean isAutomatic() {
        return lockedBy == null;
    }
}
