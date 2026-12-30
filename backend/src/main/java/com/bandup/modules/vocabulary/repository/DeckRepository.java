package com.bandup.modules.vocabulary.repository;

import com.bandup.modules.vocabulary.entity.Deck;
import com.bandup.modules.vocabulary.entity.SavedDeck;
import com.bandup.modules.vocabulary.enumType.DeckVisibility;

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
 * Learners reach a deck only together with its owner, so another learner's looks like an unknown
 * id. What everybody sees is a {@code DeckSubmission}.
 */
public interface DeckRepository extends JpaRepository<Deck, UUID> {
    Optional<Deck> findByIdAndOwnerId(UUID id, UUID ownerId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Deck> findLockedByIdAndOwnerId(UUID id, UUID ownerId);

    /** Newest first. */
    Page<Deck> findByOwnerIdAndTitleContainingIgnoreCaseOrderByIdDesc(
            UUID ownerId, String title, Pageable page);

    boolean existsByCoverObjectKey(String coverObjectKey);

    long countByOwnerIdAndVisibility(UUID ownerId, DeckVisibility visibility);

    /** For decisions about sharing, whoever owns the deck. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Deck> findLockedById(UUID id);

    /** The newest one this person saved from each of these shared decks. */
    @Query(
            """
            SELECT d.copiedFrom, MAX(d.id)
            FROM Deck d
            WHERE d.ownerId = :ownerId AND d.copiedFrom IN :sharedIds
            GROUP BY d.copiedFrom
            """)
    List<SavedDeck> findSaved(UUID ownerId, Collection<UUID> sharedIds);

    boolean existsByIntakeItemId(UUID intakeItemId);

    List<Deck> findByIntakeItemIdIn(Collection<UUID> intakeItemIds);
}
