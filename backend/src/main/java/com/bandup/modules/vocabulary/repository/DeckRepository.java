package com.bandup.modules.vocabulary.repository;

import com.bandup.modules.vocabulary.entity.Deck;

import jakarta.persistence.LockModeType;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import java.util.Optional;
import java.util.UUID;

/** Always asks for the owner, so another learner's deck looks like an unknown id. */
public interface DeckRepository extends JpaRepository<Deck, UUID> {
    Optional<Deck> findByIdAndOwnerId(UUID id, UUID ownerId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Deck> findLockedByIdAndOwnerId(UUID id, UUID ownerId);

    /** Newest first. */
    Page<Deck> findByOwnerIdAndTitleContainingIgnoreCaseOrderByIdDesc(
            UUID ownerId, String title, Pageable page);

    long countByOwnerId(UUID ownerId);
}
