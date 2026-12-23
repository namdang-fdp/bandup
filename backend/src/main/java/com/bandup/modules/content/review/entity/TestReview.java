package com.bandup.modules.content.review.entity;

import com.bandup.modules.content.review.enumType.ReviewAction;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UuidGenerator;

import java.time.Instant;
import java.util.UUID;

/** One step of a test's review. Rows are only ever added. */
@Entity
@Table(schema = "content", name = "test_review")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class TestReview {
    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    private UUID testId;

    @Enumerated(EnumType.STRING)
    private ReviewAction action;

    private UUID actorId;
    private String note;

    @CreationTimestamp
    @Column(updatable = false)
    private Instant createdAt;

    public TestReview(UUID testId, ReviewAction action, UUID actorId, String note) {
        this.testId = testId;
        this.action = action;
        this.actorId = actorId;
        this.note = note;
    }
}
