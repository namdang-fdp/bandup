package com.bandup.modules.community.entity;

import com.bandup.infrastructure.persistence.BaseEntity;
import com.bandup.modules.community.enumType.CommentState;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

/**
 * Below an article, or below one part of a test. Answers have a parent and no answers themselves.
 */
@Entity
@Table(schema = "community", name = "comment")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Comment extends BaseEntity {
    private UUID postId;

    /** The version of the test it was written below. */
    private UUID testId;

    private String partCode;
    private UUID parentCommentId;
    private UUID authorId;
    private String content;
    private Instant editedAt;

    /** Then the words are gone. The row stays only while it has answers. */
    private Instant deletedAt;

    /** By a reviewer. */
    private Instant hiddenAt;

    public static Comment onPost(UUID postId, UUID parentId, UUID authorId, String content) {
        var comment = new Comment(parentId, authorId, content);
        comment.postId = postId;
        return comment;
    }

    public static Comment onTest(
            UUID testId, String partCode, UUID parentId, UUID authorId, String content) {
        var comment = new Comment(parentId, authorId, content);
        comment.testId = testId;
        comment.partCode = partCode;
        return comment;
    }

    private Comment(UUID parentCommentId, UUID authorId, String content) {
        this.parentCommentId = parentCommentId;
        this.authorId = authorId;
        this.content = content;
    }

    public CommentState state() {
        if (deletedAt != null) return CommentState.DELETED;
        return hiddenAt == null ? CommentState.VISIBLE : CommentState.HIDDEN;
    }

    public void edit(String content, Instant now) {
        this.content = content;
        editedAt = now;
    }

    public void erase(Instant now) {
        content = "";
        deletedAt = now;
    }

    public void setHidden(boolean hidden, Instant now) {
        hiddenAt = hidden ? now : null;
    }
}
