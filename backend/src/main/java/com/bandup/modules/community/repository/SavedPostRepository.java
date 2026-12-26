package com.bandup.modules.community.repository;

import com.bandup.modules.community.entity.SavedPost;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.UUID;

public interface SavedPostRepository extends JpaRepository<SavedPost, SavedPost.Key> {
    @Modifying
    @Query(
            """
            INSERT INTO SavedPost (userId, postId, createdAt) VALUES (:userId, :postId, :now)
            ON CONFLICT DO NOTHING
            """)
    void insertIfAbsent(UUID userId, UUID postId, Instant now);

    @Modifying
    @Query("DELETE FROM SavedPost s WHERE s.userId = :userId AND s.postId = :postId")
    void remove(UUID userId, UUID postId);

    /** Last saved first. What is not public now is left out and comes back with the article. */
    @Query(
            """
            SELECT s.postId FROM SavedPost s JOIN PostPublication live ON live.postId = s.postId
            WHERE s.userId = :userId
            ORDER BY s.createdAt DESC, s.postId
            """)
    Page<UUID> findPublic(UUID userId, Pageable page);

    long countByPostId(UUID postId);
}
