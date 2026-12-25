package com.bandup.modules.vocabulary.repository;

import com.bandup.modules.vocabulary.entity.DeckCount;
import com.bandup.modules.vocabulary.entity.DeckCover;
import com.bandup.modules.vocabulary.entity.VocabItem;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface VocabItemRepository extends JpaRepository<VocabItem, UUID> {
    /** In the order they were added. */
    @EntityGraph(attributePaths = "states")
    List<VocabItem> findByDeckIdOrderById(UUID deckId);

    @EntityGraph(attributePaths = "states")
    List<VocabItem> findByDeckIdAndIdInOrderById(UUID deckId, Collection<UUID> ids);

    Optional<VocabItem> findByIdAndDeckId(UUID id, UUID deckId);

    long countByDeckId(UUID deckId);

    /**
     * A word is known when at least one direction was reviewed and no reviewed direction was wrong
     * last time. Leaves empty decks out.
     */
    @Query(
            """
            SELECT i.deck.id,
                   COUNT(i),
                   SUM(CASE WHEN EXISTS (SELECT 1 FROM ReviewState s
                                         WHERE s.item = i AND s.state = REVIEW)
                             AND NOT EXISTS (SELECT 1 FROM ReviewState s
                                             WHERE s.item = i AND s.state IN (LEARNING, RELEARNING))
                            THEN 1L ELSE 0L END)
            FROM VocabItem i
            WHERE i.deck.id IN :deckIds
            GROUP BY i.deck.id
            """)
    List<DeckCount> countByDeck(Collection<UUID> deckIds);

    /** The first card of each deck. Leaves empty decks out. */
    @Query(
            """
            SELECT i.deck.id, i.term
            FROM VocabItem i
            WHERE i.id IN (SELECT MIN(first.id)
                           FROM VocabItem first
                           WHERE first.deck.id IN :deckIds
                           GROUP BY first.deck.id)
            """)
    List<DeckCover> findCovers(Collection<UUID> deckIds);

    @EntityGraph(attributePaths = "states")
    List<VocabItem> findByIdIn(Collection<UUID> ids);

    /** Give the meanings in lower case. */
    @Query(
            "SELECT i FROM VocabItem i WHERE i.ownerId = :ownerId AND LOWER(i.meaningVi) IN :meanings")
    List<VocabItem> findByMeanings(UUID ownerId, Collection<String> meanings);

    /** Newest first. {@code pattern} is for LIKE, with a backslash as escape. */
    @EntityGraph(attributePaths = "deck")
    @Query(
            """
            SELECT i
            FROM VocabItem i
            WHERE i.ownerId = :ownerId
              AND (LOWER(i.term) LIKE LOWER(:pattern) ESCAPE '\\'
                   OR LOWER(i.meaningVi) LIKE LOWER(:pattern) ESCAPE '\\')
              AND (:dueOnly = FALSE
                   OR EXISTS (SELECT 1 FROM ReviewState s
                              WHERE s.item = i AND s.state <> NEW AND s.dueAt < :end))
              AND (:hardOnly = FALSE
                   OR EXISTS (SELECT 1 FROM ReviewState s
                              WHERE s.item = i
                                AND (s.state IN (LEARNING, RELEARNING) OR s.lapses >= 2)))
            ORDER BY i.id DESC
            """)
    Page<VocabItem> search(
            UUID ownerId,
            String pattern,
            boolean dueOnly,
            boolean hardOnly,
            Instant end,
            Pageable page);
}
