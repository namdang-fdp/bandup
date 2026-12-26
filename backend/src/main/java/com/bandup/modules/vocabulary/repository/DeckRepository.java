package com.bandup.modules.vocabulary.repository;

import com.bandup.modules.vocabulary.entity.Deck;
import com.bandup.modules.vocabulary.enumType.DeckVisibility;

import jakarta.persistence.LockModeType;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import java.util.Optional;
import java.util.UUID;

/**
 * Asks for the owner or for a shared deck, so another learner's own deck looks like an unknown id.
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

    Optional<Deck> findByIdAndVisibility(UUID id, DeckVisibility visibility);

    /** Newest first. */
    Page<Deck> findByVisibilityAndTitleContainingIgnoreCaseOrderByIdDesc(
            DeckVisibility visibility, String title, Pageable page);
}
