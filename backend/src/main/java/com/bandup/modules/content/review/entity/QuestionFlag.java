package com.bandup.modules.content.review.entity;

import com.bandup.modules.content.review.enumType.FlagReason;
import com.bandup.modules.content.review.enumType.FlagStatus;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

/** Something a learner found wrong with a published test. Without a question it is all of it. */
@Entity
@Table(schema = "content", name = "question_flag")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class QuestionFlag {
    @Id private UUID id;

    private UUID testId;
    private UUID questionId;
    private UUID reporterId;

    @Enumerated(EnumType.STRING)
    private FlagReason reason;

    private String note;

    @Enumerated(EnumType.STRING)
    private FlagStatus status;

    private UUID resolvedBy;
    private Instant resolvedAt;
    private Instant createdAt;

    public void close(FlagStatus outcome, UUID actorId) {
        status = outcome;
        resolvedBy = actorId;
        resolvedAt = Instant.now();
    }
}
