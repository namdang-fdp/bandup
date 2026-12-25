package com.bandup.modules.engagement.entity;

import com.bandup.modules.engagement.enumType.Badge;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;

import lombok.Getter;

import java.time.LocalDate;
import java.util.UUID;

/** A badge the learner has. Never taken back. */
@Entity
@Table(schema = "engagement", name = "badge")
@IdClass(LearnerBadge.Key.class)
@Getter
public class LearnerBadge {
    public record Key(UUID userId, Badge code) {}

    @Id private UUID userId;

    @Id
    @Enumerated(EnumType.STRING)
    private Badge code;

    /** The learner's day on which it was given. */
    private LocalDate earnedOn;
}
