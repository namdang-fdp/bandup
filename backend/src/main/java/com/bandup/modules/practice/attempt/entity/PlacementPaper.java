package com.bandup.modules.practice.attempt.entity;

import com.bandup.modules.practice.enumType.Skill;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

/** The published test that places learners in one skill. */
@Entity
@Table(schema = "practice", name = "placement_paper")
@Getter
@Setter
public class PlacementPaper {
    @Id
    @Enumerated(EnumType.STRING)
    private Skill skill;

    private UUID testId;
    private UUID chosenBy;
    private Instant chosenAt;
}
