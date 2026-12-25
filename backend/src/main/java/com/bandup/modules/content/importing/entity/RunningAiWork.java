package com.bandup.modules.content.importing.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.Getter;

import java.time.Instant;
import java.util.UUID;

/** The one import or generation a person has running. */
@Entity
@Table(schema = "content", name = "running_ai_work")
@Getter
public class RunningAiWork {
    @Id private UUID userId;
    private UUID jobId;
    private Instant startedAt;
}
