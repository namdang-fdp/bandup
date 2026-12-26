package com.bandup.modules.community.entity;

import com.bandup.modules.community.enumType.ReactionType;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.Getter;

import org.hibernate.annotations.UuidGenerator;

import java.time.Instant;
import java.util.UUID;

/** One learner has one reaction to an article. */
@Entity
@Table(schema = "community", name = "post_reaction")
@Getter
public class PostReaction {
    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    private UUID postId;
    private UUID userId;

    @Enumerated(EnumType.STRING)
    private ReactionType type;

    private Instant createdAt;
}
