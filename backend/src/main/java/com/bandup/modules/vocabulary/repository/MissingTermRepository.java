package com.bandup.modules.vocabulary.repository;

import com.bandup.modules.vocabulary.entity.MissingTerm;
import com.bandup.modules.vocabulary.entity.VocabItem;

import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.UUID;

public interface MissingTermRepository extends JpaRepository<MissingTerm, UUID> {
    /** Newest first. A word missed several times is there once, as it was the last time. */
    @EntityGraph(attributePaths = "item")
    @Query(
            """
            SELECT t
            FROM MissingTerm t
            WHERE t.exercise.userId = :userId
              AND NOT EXISTS (SELECT 1 FROM MissingTerm later
                              WHERE later.exercise.userId = :userId
                                AND LOWER(later.termVi) = LOWER(t.termVi)
                                AND later.id > t.id)
            ORDER BY t.id DESC
            """)
    Page<MissingTerm> findWords(UUID userId, Pageable page);

    /** The English of what the learner missed before this exercise, newest first. */
    @Query(
            """
            SELECT t.suggestedEn
            FROM MissingTerm t
            WHERE t.exercise.userId = :userId AND t.exercise.id < :exerciseId
            ORDER BY t.id DESC
            """)
    List<String> findEarlier(UUID userId, UUID exerciseId, Limit limit);

    /** The cards that were made from the same word before. Give both texts in lower case. */
    @Query(
            """
            SELECT t.item
            FROM MissingTerm t
            WHERE t.exercise.userId = :userId
              AND LOWER(t.termVi) = :termVi
              AND LOWER(t.suggestedEn) = :suggestedEn
            ORDER BY t.id DESC
            """)
    List<VocabItem> findCards(UUID userId, String termVi, String suggestedEn, Limit limit);

    /** The newest cards made from missing words. */
    @Query(
            """
            SELECT i
            FROM MissingTerm t
            JOIN t.item i
            WHERE t.exercise.userId = :userId
            ORDER BY i.id DESC
            """)
    List<VocabItem> findNewestCards(UUID userId, Limit limit);
}
