package com.bandup.modules.community.repository;

import com.bandup.modules.community.entity.PostReview;
import com.bandup.modules.community.enumType.PostReviewAction;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Ids are UUIDv7, so they sort by time. */
public interface PostReviewRepository extends JpaRepository<PostReview, UUID> {
    List<PostReview> findByPostIdOrderById(UUID postId);

    Optional<PostReview> findFirstByPostIdAndActionOrderByIdDesc(
            UUID postId, PostReviewAction action);

    List<PostReview> findByPostIdInAndActionOrderById(
            Collection<UUID> postIds, PostReviewAction action);

    /** The newest step of each article, if it has one. */
    @Query(
            """
            SELECT r FROM PostReview r
            WHERE r.postId IN :postIds
              AND NOT EXISTS (SELECT 1 FROM PostReview newer
                              WHERE newer.postId = r.postId AND newer.id > r.id)
            """)
    List<PostReview> findLast(Collection<UUID> postIds);
}
