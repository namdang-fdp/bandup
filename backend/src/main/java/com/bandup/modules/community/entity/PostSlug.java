package com.bandup.modules.community.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import lombok.Getter;

import java.time.Instant;
import java.util.UUID;

/** An address an article has or had. It never goes to another article. */
@Entity
@Table(schema = "community", name = "post_slug")
@Getter
public class PostSlug {
    @Id private String slug;
    private UUID postId;
    private Instant createdAt;
}
