package com.bandup.modules.vocabulary.repository;

import com.bandup.modules.vocabulary.entity.DeckCount;
import com.bandup.modules.vocabulary.entity.VocabItem;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface VocabItemRepository extends JpaRepository<VocabItem, UUID> {
    /** In the order they were added. */
    List<VocabItem> findByDeckIdOrderById(UUID deckId);

    Optional<VocabItem> findByIdAndDeckId(UUID id, UUID deckId);

    long countByDeckId(UUID deckId);

    /** Leaves empty decks out. */
    @Query(
            """
            SELECT i.deck.id, COUNT(i)
            FROM VocabItem i
            WHERE i.deck.id IN :deckIds
            GROUP BY i.deck.id
            """)
    List<DeckCount> countByDeck(Collection<UUID> deckIds);
}
