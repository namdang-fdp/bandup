package com.bandup.modules.community.entity;

import com.bandup.modules.community.enumType.PostReviewAction;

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

/** One step in the life of an article. Only added to. */
@Entity
@Table(schema = "community", name = "post_review")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class PostReview {
    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    private UUID postId;

    @Enumerated(EnumType.STRING)
    private PostReviewAction action;

    private UUID actorId;
    private String note;
    @CreationTimestamp private Instant createdAt;

    public PostReview(UUID postId, PostReviewAction action, UUID actorId, String note) {
        this.postId = postId;
        this.action = action;
        this.actorId = actorId;
        this.note = note;
    }
}
