package com.bandup.modules.community.repository;

import com.bandup.modules.community.entity.PostSlug;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.UUID;

public interface PostSlugRepository extends JpaRepository<PostSlug, String> {
    /** Returns 0 when an article has it already. Waits for whoever is just taking it. */
    @Modifying
    @Query(
            """
            INSERT INTO PostSlug (slug, postId, createdAt) VALUES (:slug, :postId, :now)
            ON CONFLICT DO NOTHING
            """)
    int insertIfAbsent(String slug, UUID postId, Instant now);

    boolean existsBySlugAndPostId(String slug, UUID postId);
}
