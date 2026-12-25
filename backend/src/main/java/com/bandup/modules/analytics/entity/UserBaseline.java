package com.bandup.modules.analytics.entity;

import com.bandup.modules.analytics.enumType.Skill;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.Getter;
import lombok.Setter;

import org.hibernate.annotations.UuidGenerator;

import java.time.Instant;
import java.util.UUID;

/** The learner's own usual time for a type of question, over all their attempts so far. */
@Entity
@Table(schema = "analytics", name = "user_baseline")
@Getter
@Setter
public class UserBaseline {
    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    private UUID userId;

    @Enumerated(EnumType.STRING)
    private Skill skill;

    private String questionType;
    private int medianTimeMs;
    private int sampleSize;
    private Instant updatedAt;
}
