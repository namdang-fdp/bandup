package com.bandup.modules.community.repository;

import com.bandup.modules.community.entity.Comment;
import com.bandup.modules.community.entity.Tally;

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

/**
 * Ids are UUIDv7, so they sort by time. {@code unseen} names the authors the reader must not see
 * and is never empty. Hidden comments are listed for their author, and for everyone when {@code
 * all}.
 */
public interface CommentRepository extends JpaRepository<Comment, UUID> {
    String SHOWN =
            """
            c.deletedAt IS NULL
            AND (c.hiddenAt IS NULL OR c.authorId = :readerId OR :all = true)
            AND c.authorId NOT IN :unseen
            """;

    /** An answer that keeps the place of a comment that is gone. */
    String ANSWERED =
            """
            EXISTS (SELECT 1 FROM Comment a
                    WHERE a.parentCommentId = c.id AND a.deletedAt IS NULL
                      AND a.hiddenAt IS NULL AND a.authorId NOT IN :unseen)
            """;

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Comment> findLockedById(UUID id);

    @Query(
            "SELECT c FROM Comment c WHERE c.postId = :postId AND c.parentCommentId IS NULL"
                    + " AND c.authorId NOT IN :unseen AND (("
                    + SHOWN
                    + ") OR "
                    + ANSWERED
                    + ")")
    Page<Comment> findOnPost(
            UUID postId, UUID readerId, boolean all, Collection<UUID> unseen, Pageable page);

    @Query(
            "SELECT c FROM Comment c WHERE c.testId IN :testIds AND c.partCode IN :parts"
                    + " AND c.parentCommentId IS NULL AND c.authorId NOT IN :unseen AND (("
                    + SHOWN
                    + ") OR "
                    + ANSWERED
                    + ")")
    Page<Comment> findOnTests(
            Collection<UUID> testIds,
            Collection<String> parts,
            UUID readerId,
            boolean all,
            Collection<UUID> unseen,
            Pageable page);

    @Query(
            "SELECT c FROM Comment c WHERE c.parentCommentId = :parentId AND "
                    + SHOWN
                    + " ORDER BY c.id")
    Page<Comment> findAnswers(
            UUID parentId, UUID readerId, boolean all, Collection<UUID> unseen, Pageable page);

    @Query(
            "SELECT c.parentCommentId, count(*) FROM Comment c WHERE c.parentCommentId IN :parentIds AND "
                    + SHOWN
                    + " GROUP BY c.parentCommentId")
    List<Tally> countAnswers(
            Collection<UUID> parentIds, UUID readerId, boolean all, Collection<UUID> unseen);

    /** Those among the first three answers to each comment that the reader may see. */
    @Query(
            "SELECT c FROM Comment c WHERE c.parentCommentId IN :parentIds AND "
                    + SHOWN
                    + " AND (SELECT count(*) FROM Comment b"
                    + " WHERE b.parentCommentId = c.parentCommentId AND b.id < c.id) < 3"
                    + " ORDER BY c.id")
    List<Comment> findFirstAnswers(
            Collection<UUID> parentIds, UUID readerId, boolean all, Collection<UUID> unseen);

    boolean existsByParentCommentId(UUID parentId);

    /** What everyone could see. */
    @Query(
            """
            SELECT c.postId, count(*) FROM Comment c
            WHERE c.postId IN :postIds AND c.deletedAt IS NULL AND c.hiddenAt IS NULL
            GROUP BY c.postId
            """)
    List<Tally> count(Collection<UUID> postIds);
}
