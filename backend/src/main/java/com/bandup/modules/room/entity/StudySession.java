package com.bandup.modules.room.entity;

import com.bandup.modules.room.enumType.StudyStatus;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

/** One learner studying, in a room or alone. At most one runs at a time. */
@Entity
@Table(schema = "room", name = "study_session")
@Getter
public class StudySession {
    @Id private UUID id;
    private UUID userId;

    /** Null when alone. */
    private UUID roomId;

    @Enumerated(EnumType.STRING)
    private StudyStatus status;

    private Instant startedAt;
    private Instant endedAt;

    /** Last sign of an open room page. */
    private Instant lastSeenAt;

    /** Last sign of a person: a touch, a key, a click. */
    private Instant lastActiveAt;

    /** Of the finished stretches. */
    @Setter private int focusSeconds;

    public void end(Instant at) {
        status = StudyStatus.ENDED;
        endedAt = at.isBefore(startedAt) ? startedAt : at;
    }
}
