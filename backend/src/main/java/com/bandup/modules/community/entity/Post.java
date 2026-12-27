package com.bandup.modules.community.entity;

import com.bandup.infrastructure.persistence.BaseEntity;
import com.bandup.modules.community.enumType.PostStatus;
import com.bandup.modules.community.enumType.PostVisibility;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** The author's copy of an article. Never show it to anyone but the author and reviewers. */
@Entity
@Table(schema = "community", name = "post")
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Post extends BaseEntity {
    @Column(updatable = false)
    @Setter(AccessLevel.NONE)
    private UUID authorId;

    private String title = "";

    /** The current address. Null until the first publication. */
    private String slug;

    @JdbcTypeCode(SqlTypes.JSON)
    private RichNode content = new RichNode("doc", null, null, null, List.of());

    @Enumerated(EnumType.STRING)
    private PostStatus status = PostStatus.DRAFT;

    @Enumerated(EnumType.STRING)
    private PostVisibility visibility = PostVisibility.EVERYONE;

    /** May name tags that were deleted since. */
    @JdbcTypeCode(SqlTypes.ARRAY)
    private List<UUID> tagIds = List.of();

    private UUID coverImageId;

    /** Goes up with every change, so a save based on an older copy can be refused. */
    private int editVersion;

    /** Null when it was written on the web. */
    private UUID intakeItemId;

    private Instant firstPublishedAt;
    private Instant featuredAt;
    private boolean commentsLocked;

    /** Changed by a query only, so that readers do not wait for each other here. */
    @Column(updatable = false)
    @Setter(AccessLevel.NONE)
    private long viewCount;

    public Post(UUID authorId) {
        this.authorId = authorId;
    }

    public void changed() {
        editVersion++;
    }
}
