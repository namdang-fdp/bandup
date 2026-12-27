package com.bandup.modules.community.repository;

import com.bandup.modules.community.entity.Post;
import com.bandup.modules.community.enumType.PostStatus;

import jakarta.persistence.LockModeType;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PostRepository extends JpaRepository<Post, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Post> findLockedById(UUID id);

    boolean existsByIntakeItemId(UUID intakeItemId);

    List<Post> findByIntakeItemIdIn(Collection<UUID> intakeItemIds);

    /** A new article nobody has typed into yet. */
    Optional<Post> findFirstByAuthorIdAndStatusAndEditVersion(
            UUID authorId, PostStatus status, int editVersion);

    @Query(
            """
            SELECT count(p) FROM Post p
            WHERE p.authorId = :authorId
              AND NOT EXISTS (SELECT 1 FROM PostPublication live WHERE live.postId = p.id)
            """)
    long countUnpublished(UUID authorId);

    long countByAuthorIdAndStatus(UUID authorId, PostStatus status);

    long countByFeaturedAtNotNull();

    /** Last changed first. */
    @Query(
            """
            SELECT p FROM Post p
            WHERE p.authorId = :authorId
              AND (:status IS NULL OR p.status = :status)
            ORDER BY p.updatedAt DESC, p.id DESC
            """)
    Page<Post> findMine(UUID authorId, PostStatus status, Pageable page);

    /**
     * What reviewers may see: whatever waits, is public or was taken down. The one that waits
     * longest comes first.
     */
    @Query(
            """
            SELECT p FROM Post p
            WHERE (p.status IN (IN_REVIEW, PUBLISHED, REMOVED)
                   OR EXISTS (SELECT 1 FROM PostPublication live WHERE live.postId = p.id))
              AND (:status IS NULL OR p.status = :status)
              AND LOCATE(LOWER(:title), LOWER(p.title)) > 0
            ORDER BY CASE WHEN p.status = IN_REVIEW THEN 0 ELSE 1 END,
                     CASE WHEN p.status = IN_REVIEW THEN p.updatedAt END,
                     p.updatedAt DESC, p.id
            """)
    Page<Post> findSubmitted(PostStatus status, String title, Pageable page);
}
