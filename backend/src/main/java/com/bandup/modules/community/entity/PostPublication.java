package com.bandup.modules.community.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PostLoad;
import jakarta.persistence.PostPersist;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.springframework.data.domain.Persistable;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** What everyone reads. Exists only while the article is public. */
@Entity
@Table(schema = "community", name = "post_publication")
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class PostPublication implements Persistable<UUID> {
    @Id
    @Setter(AccessLevel.NONE)
    private UUID postId;

    @Setter(AccessLevel.NONE)
    private UUID authorId;

    private String title;
    private String excerpt;

    @JdbcTypeCode(SqlTypes.JSON)
    private RichNode content;

    /** Every picture in the text, and the cover. */
    @JdbcTypeCode(SqlTypes.ARRAY)
    private List<UUID> imageIds;

    private UUID coverImageId;
    private int readingMinutes;
    private String searchText;

    @Setter(AccessLevel.NONE)
    private Instant publishedAt;

    private Instant updatedAt;

    @Transient
    @Getter(AccessLevel.NONE)
    private boolean stored;

    public PostPublication(Post post) {
        postId = post.getId();
        authorId = post.getAuthorId();
        publishedAt = post.getFirstPublishedAt();
    }

    @Override
    public UUID getId() {
        return postId;
    }

    @Override
    public boolean isNew() {
        return !stored;
    }

    @PostLoad
    @PostPersist
    void markStored() {
        stored = true;
    }
}
