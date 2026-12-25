package com.bandup.modules.analytics.entity;

import com.bandup.modules.analytics.dto.request.RecordEventsRequest.Payload;
import com.bandup.modules.analytics.enumType.EventType;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.Getter;
import lombok.Setter;

import org.hibernate.annotations.Immutable;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.springframework.data.domain.Persistable;

import java.time.Instant;
import java.util.UUID;

/** Raw and never changed. The browser makes the id, so saving must only ever insert. */
@Entity
@Immutable
@Table(schema = "analytics", name = "attempt_event")
@Getter
@Setter
public class AttemptEvent implements Persistable<UUID> {
    @Id private UUID id;
    private UUID userId;
    private UUID attemptId;
    private UUID sectionId;
    private UUID questionId;

    @Enumerated(EnumType.STRING)
    private EventType eventType;

    private Integer schemaVersion;
    private UUID sessionId;
    private Integer seq;
    private Long elapsedMs;

    @JdbcTypeCode(SqlTypes.JSON)
    private Payload payload;

    private Instant clientTs;
    private Instant receivedAt;

    /** Otherwise JPA would look for the id and write over that row. */
    @Override
    public boolean isNew() {
        return true;
    }
}
