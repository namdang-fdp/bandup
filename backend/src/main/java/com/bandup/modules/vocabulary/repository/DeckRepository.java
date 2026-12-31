package com.bandup.modules.vocabulary.repository;

import com.bandup.modules.vocabulary.entity.Deck;
import com.bandup.modules.vocabulary.entity.SavedDeck;
import com.bandup.modules.vocabulary.enumType.DeckVisibility;

import jakarta.persistence.LockModeType;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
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

    long countByOwnerIdAndVisibilityAndSavedWordsFalse(UUID ownerId, DeckVisibility visibility);

    Optional<Deck> findByOwnerIdAndSavedWordsTrue(UUID ownerId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Deck> findLockedByOwnerIdAndSavedWordsTrue(UUID ownerId);

    /** Does nothing when there is one. Two attempts may be handed in at once. */
    @Modifying
    @Query(
            value =
                    """
                    INSERT INTO vocabulary.deck
                      (id, owner_id, title, visibility, saved_words, created_at, updated_at)
                    VALUES (uuidv7(), :ownerId, :title, 'PRIVATE', true, now(), now())
                    ON CONFLICT (owner_id) WHERE saved_words DO NOTHING
                    """,
            nativeQuery = true)
    void addSavedWords(UUID ownerId, String title);

    /** Where decks about a passage come from, if nobody and nothing has linked them. */
    @Query(
            """
            SELECT DISTINCT d.source FROM Deck d
            WHERE d.kind = READING AND d.source IS NOT NULL
              AND d.testId IS NULL AND d.readingChosen = FALSE
            """)
    List<String> findUnlinkedSources();

    @Modifying
    @Query(
            """
            UPDATE Deck d SET d.testId = :testId, d.partCode = :partCode
            WHERE d.kind = READING AND d.source = :source
              AND d.testId IS NULL AND d.readingChosen = FALSE
            """)
    void link(String source, UUID testId, String partCode);

    /** The decks learners saved from this one follow what was decided about it. */
    @Modifying
    @Query(
            """
            UPDATE Deck d
            SET d.testId = :testId, d.partCode = :partCode, d.readingChosen = TRUE
            WHERE d.copiedFrom = :sharedId
            """)
    void chooseForCopies(UUID sharedId, UUID testId, String partCode);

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
