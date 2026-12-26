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

/** A learner an administrator keeps out of calls. */
@Entity
@Table(schema = "room", name = "call_lock")
@Getter
@AllArgsConstructor
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class CallLock {
    @Id private UUID userId;
    private UUID lockedBy;
    private Instant createdAt;
}
