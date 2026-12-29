package com.bandup.modules.community.service.impl;

import static com.bandup.infrastructure.erasure.ErasureStep.anonymise;
import static com.bandup.infrastructure.erasure.ErasureStep.delete;
import static com.bandup.infrastructure.erasure.ErasureStep.forget;
import static com.bandup.infrastructure.erasure.ErasureStep.update;

import com.bandup.common.erasure.PersonalData;
import com.bandup.infrastructure.erasure.ErasureStep;
import com.bandup.infrastructure.erasure.SchemaEraser;
import com.bandup.infrastructure.erasure.SchemaEraser.FileColumn;
import com.bandup.infrastructure.erasure.SchemaErasers;

import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Articles, comments and friends of one learner. A comment with answers leaves its place. */
@Service
public class CommunityErasureServiceImpl implements PersonalData {
    private static final String POSTS = "(SELECT id FROM post WHERE author_id = :user)";
    private static final String COMMENTS = "(SELECT id FROM comment WHERE author_id = :user)";
    private static final String UNANSWERED =
            "NOT EXISTS (SELECT 1 FROM comment answer WHERE answer.parent_comment_id = comment.id)";

    private static final List<ErasureStep> STEPS =
            List.of(
                    delete("report", "post_id IN " + POSTS + " OR comment_id IN " + COMMENTS),
                    delete("report", "reporter_id = :user AND status = 'OPEN'"),
                    update("report", "reporter_id = NULL, note = NULL", "reporter_id = :user"),
                    forget("report", "closed_by"),
                    delete("post_image", "post_id IN " + POSTS, "object_key"),
                    // From the last answer up to the first comment.
                    delete("comment", "post_id IN " + POSTS + " AND " + UNANSWERED),
                    // Everything else about an article goes with it.
                    delete("post", "author_id = :user"),
                    delete("comment", "author_id = :user AND " + UNANSWERED),
                    // As Comment.erase: the words go, the place stays for the answers.
                    update(
                            "comment",
                            "author_id = :nobody, content = '', deleted_at = coalesce(deleted_at, now())",
                            "author_id = :user"),
                    // As when somebody deletes an answer: a deleted comment stays only while it has
                    // one.
                    delete("comment", "deleted_at IS NOT NULL AND " + UNANSWERED),
                    delete("post_reaction", "user_id = :user"),
                    delete("saved_post", "user_id = :user"),
                    delete("friendship", "requester_id = :user OR addressee_id = :user"),
                    delete("block", "blocker_id = :user OR blocked_id = :user"),
                    anonymise("post_review", "actor_id"));

    private final SchemaEraser eraser;

    CommunityErasureServiceImpl(SchemaErasers erasers) {
        eraser = erasers.of("community", new FileColumn("post_image", "object_key"));
    }

    @Override
    public String part() {
        return "community";
    }

    @Override
    public Map<String, Long> count(UUID userId) {
        return Map.of(
                "posts",
                eraser.count("post", "author_id = :user", userId),
                "comments",
                eraser.count("comment", "author_id = :user AND deleted_at IS NULL", userId));
    }

    @Override
    public void erase(UUID userId) {
        eraser.run(userId, STEPS);
        eraser.deleteFiles(userId);
    }
}
