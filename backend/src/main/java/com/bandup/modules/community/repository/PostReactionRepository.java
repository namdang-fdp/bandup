package com.bandup.modules.community.repository;

import com.bandup.modules.community.entity.PostReaction;
import com.bandup.modules.community.entity.ReactionTally;
import com.bandup.modules.community.enumType.ReactionType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PostReactionRepository extends JpaRepository<PostReaction, UUID> {
    /** One statement, so quick clicks can neither fail nor count twice. */
    @Modifying
    @Query(
            """
            INSERT INTO PostReaction (postId, userId, type, createdAt)
            VALUES (:postId, :userId, :type, :now)
            ON CONFLICT (postId, userId) DO UPDATE SET type = excluded.type
            """)
    void set(UUID postId, UUID userId, ReactionType type, Instant now);

    @Modifying
    @Query("DELETE FROM PostReaction r WHERE r.postId = :postId AND r.userId = :userId")
    void remove(UUID postId, UUID userId);

    Optional<PostReaction> findByPostIdAndUserId(UUID postId, UUID userId);

    @Query(
            """
            SELECT r.postId, r.type, count(*) FROM PostReaction r
            WHERE r.postId IN :postIds
            GROUP BY r.postId, r.type
            """)
    List<ReactionTally> count(Collection<UUID> postIds);
}
