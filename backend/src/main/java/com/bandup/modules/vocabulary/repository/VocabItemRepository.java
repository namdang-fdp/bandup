package com.bandup.modules.vocabulary.repository;

import com.bandup.modules.vocabulary.entity.DeckCopy;
import com.bandup.modules.vocabulary.entity.DeckCount;
import com.bandup.modules.vocabulary.entity.DeckCover;
import com.bandup.modules.vocabulary.entity.KnownCard;
import com.bandup.modules.vocabulary.entity.VocabItem;

import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;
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
                            THEN 1L ELSE 0L END),
                   (SELECT MAX(s.lastReviewedAt) FROM ReviewState s
                    WHERE s.item.deck.id = i.deck.id)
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

    /** In all decks of one person. Give the terms in lower case. */
    @Query(
            """
            SELECT i.term, i.meaningVi, d.id, d.title
            FROM VocabItem i JOIN i.deck d
            WHERE i.ownerId = :ownerId AND LOWER(i.term) IN :terms
            ORDER BY d.id, i.id
            """)
    List<KnownCard> findKnown(UUID ownerId, Collection<String> terms);

    /**
     * Decks of one person with more than half of these words, the closest first.
     *
     * @param terms in lower case
     * @param total how many words there are
     * @param exceptItems decks made from these items of a package do not count
     */
    @Query(
            """
            SELECT d.id, d.title, COUNT(DISTINCT LOWER(i.term))
            FROM VocabItem i JOIN i.deck d
            WHERE i.ownerId = :ownerId AND LOWER(i.term) IN :terms
              AND (d.intakeItemId IS NULL OR d.intakeItemId NOT IN :exceptItems)
            GROUP BY d.id, d.title
            HAVING COUNT(DISTINCT LOWER(i.term)) * 2 > :total
            ORDER BY COUNT(DISTINCT LOWER(i.term)) DESC, d.id
            """)
    List<DeckCopy> findCopies(
            Collection<String> terms,
            long total,
            UUID ownerId,
            Collection<UUID> exceptItems,
            Limit limit);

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

    /** The cards of one person for these words, oldest first. Give the terms in lower case. */
    @Query(
            """
            SELECT i FROM VocabItem i JOIN FETCH i.deck
            WHERE i.ownerId = :ownerId AND LOWER(i.term) IN :terms
            ORDER BY i.id
            """)
    List<VocabItem> findByTerms(UUID ownerId, Collection<String> terms);

    /** Which of these words the person knows, in the sense of {@link #countByDeck}. */
    @Query(
            """
            SELECT DISTINCT LOWER(i.term) FROM VocabItem i
            WHERE i.ownerId = :ownerId AND LOWER(i.term) IN :terms
              AND EXISTS (SELECT 1 FROM ReviewState s WHERE s.item = i AND s.state = REVIEW)
              AND NOT EXISTS (SELECT 1 FROM ReviewState s
                              WHERE s.item = i AND s.state IN (LEARNING, RELEARNING))
            """)
    Set<String> findKnownTerms(UUID ownerId, Collection<String> terms);
}
