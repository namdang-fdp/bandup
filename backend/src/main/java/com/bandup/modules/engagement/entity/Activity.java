package com.bandup.modules.engagement.entity;

import com.bandup.modules.engagement.enumType.ActivitySource;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;

import lombok.Getter;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/** What one event added to one day of a learner. Never changed. */
@Entity
@Table(schema = "engagement", name = "activity")
@IdClass(Activity.Key.class)
@Getter
public class Activity {
    public record Key(ActivitySource source, UUID sourceId, LocalDate activityDate) {}

    @Id
    @Enumerated(EnumType.STRING)
    private ActivitySource source;

    @Id private UUID sourceId;
    @Id private LocalDate activityDate;
    private UUID userId;
    private int seconds;
    private int answers;
    private Instant receivedAt;

    /** Only for sentences. */
    private Instant studiedAt;
}
