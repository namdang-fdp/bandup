package com.bandup.modules.community.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;

import lombok.Getter;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(schema = "community", name = "saved_post")
@IdClass(SavedPost.Key.class)
@Getter
public class SavedPost {
    public record Key(UUID userId, UUID postId) {}

    @Id private UUID userId;
    @Id private UUID postId;
    private Instant createdAt;
}
