package com.bandup.modules.vocabulary.repository;

import com.bandup.modules.vocabulary.entity.DeckCount;
import com.bandup.modules.vocabulary.entity.DeckCover;
import com.bandup.modules.vocabulary.entity.VocabItem;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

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
}
