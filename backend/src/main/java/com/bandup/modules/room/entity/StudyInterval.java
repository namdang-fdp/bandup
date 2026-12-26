package com.bandup.modules.room.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import org.hibernate.annotations.UuidGenerator;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

/** A stretch of focus. Open while the clock runs. */
@Entity
@Table(schema = "room", name = "study_interval")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class StudyInterval {
    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    private UUID studySessionId;
    private UUID userId;
    private Instant startedAt;
    @Setter private Instant endedAt;

    /** Whether other modules know. They are told once it can no longer shrink. */
    @Setter private boolean announced;

    public StudyInterval(StudySession session, Instant startedAt) {
        studySessionId = session.getId();
        userId = session.getUserId();
        this.startedAt = startedAt;
    }

    public long seconds() {
        return Duration.between(startedAt, endedAt).toSeconds();
    }
}
