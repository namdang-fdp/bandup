package com.bandup.modules.vocabulary.repository;

import com.bandup.modules.vocabulary.entity.DeckCopy;
import com.bandup.modules.vocabulary.entity.DeckSubmission;
import com.bandup.modules.vocabulary.enumType.DeckKind;
import com.bandup.modules.vocabulary.enumType.SubmissionStatus;

import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface DeckSubmissionRepository extends JpaRepository<DeckSubmission, UUID> {
    @EntityGraph(attributePaths = "deck")
    Optional<DeckSubmission> findByDeckIdAndStatus(UUID deckId, SubmissionStatus status);

    @EntityGraph(attributePaths = "deck")
    List<DeckSubmission> findByDeckIdIn(Collection<UUID> deckIds);

    /** Newest first. The library has the title that was approved. */
    Page<DeckSubmission> findByStatusAndTitleContainingIgnoreCaseOrderByPublishedAtDescIdDesc(
            SubmissionStatus status, String title, Pageable page);

    Page<DeckSubmission>
            findByStatusAndKindAndTitleContainingIgnoreCaseOrderByPublishedAtDescIdDesc(
                    SubmissionStatus status, DeckKind kind, String title, Pageable page);

    /** Oldest first. */
    @EntityGraph(attributePaths = "deck")
    Page<DeckSubmission> findByStatusOrderById(SubmissionStatus status, Pageable page);

    @Query(
            """
            SELECT s.coverObjectKey FROM DeckSubmission s
            WHERE s.deck.id = :deckId AND s.coverObjectKey IS NOT NULL
            """)
    List<String> findCoverKeys(UUID deckId);

    boolean existsByCoverObjectKey(String coverObjectKey);

    /** At once, because the next copy takes its place in a unique index. */
    @Modifying
    @Query("DELETE FROM DeckSubmission s WHERE s.id = :id")
    void deleteNow(UUID id);

    /**
     * Shared decks with more than half of these words, the closest first.
     *
     * @param terms in lower case
     * @param total how many words there are
     * @param except a deck is no copy of itself; any other id for none
     */
    @Query(
            """
            SELECT s.deck.id, s.title, COUNT(DISTINCT LOWER(c.term))
            FROM SubmittedCard c JOIN c.submission s
            WHERE s.status = PUBLISHED AND s.deck.id <> :except AND LOWER(c.term) IN :terms
            GROUP BY s.id, s.deck.id, s.title
            HAVING COUNT(DISTINCT LOWER(c.term)) * 2 > :total
            ORDER BY COUNT(DISTINCT LOWER(c.term)) DESC, s.id
            """)
    List<DeckCopy> findCopies(Collection<String> terms, long total, UUID except, Limit limit);

    /** The shared decks of a test in any of these versions, the one published last first. */
    @EntityGraph(attributePaths = "deck")
    @Query(
            """
            SELECT s FROM DeckSubmission s
            WHERE s.status = PUBLISHED AND s.testId IN :testIds
            ORDER BY s.publishedAt DESC, s.id DESC
            """)
    List<DeckSubmission> findLinkedTo(Collection<UUID> testIds);

    /** Every shared deck of a part, the one published last first. */
    @EntityGraph(attributePaths = "deck")
    @Query(
            """
            SELECT s FROM DeckSubmission s
            WHERE s.status = PUBLISHED AND s.testId IS NOT NULL
            ORDER BY s.publishedAt DESC, s.id DESC
            """)
    List<DeckSubmission> findLinked();

    /** As for decks: a copy follows what a person decided about its deck. */
    @Query(
            """
            SELECT DISTINCT s.source FROM DeckSubmission s
            WHERE s.kind = READING AND s.source IS NOT NULL
              AND s.testId IS NULL AND s.deck.readingChosen = FALSE
            """)
    List<String> findUnlinkedSources();

    @Modifying
    @Query(
            """
            UPDATE DeckSubmission s SET s.testId = :testId, s.partCode = :partCode
            WHERE s.kind = READING AND s.source = :source AND s.testId IS NULL
              AND s.deck.id IN (SELECT d.id FROM Deck d WHERE d.readingChosen = FALSE)
            """)
    void link(String source, UUID testId, String partCode);
}
