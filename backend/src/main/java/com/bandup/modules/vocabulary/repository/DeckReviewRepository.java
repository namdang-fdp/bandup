package com.bandup.modules.vocabulary.repository;

import com.bandup.modules.vocabulary.entity.DeckReview;
import com.bandup.modules.vocabulary.enumType.DeckReviewAction;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface DeckReviewRepository extends JpaRepository<DeckReview, UUID> {
    List<DeckReview> findByDeckIdOrderById(UUID deckId);

    List<DeckReview> findByDeckIdInAndAction(Collection<UUID> deckIds, DeckReviewAction action);

    int countByDeckIdAndAction(UUID deckId, DeckReviewAction action);
}
