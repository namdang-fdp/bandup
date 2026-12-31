package com.bandup.modules.vocabulary.repository;

import com.bandup.modules.vocabulary.entity.KnownCard;
import com.bandup.modules.vocabulary.entity.LevelCount;
import com.bandup.modules.vocabulary.entity.SaidWord;
import com.bandup.modules.vocabulary.entity.SharedMeaning;
import com.bandup.modules.vocabulary.entity.SubmittedCard;

import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface SubmittedCardRepository extends JpaRepository<SubmittedCard, UUID> {
    /** In the order of the deck. */
    List<SubmittedCard> findBySubmissionIdOrderById(UUID submissionId);

    /** In the decks everybody sees. Give the terms in lower case. */
    @Query(
            """
            SELECT c.term, c.meaningVi, s.deck.id, s.title
            FROM SubmittedCard c JOIN c.submission s
            WHERE s.status = PUBLISHED AND LOWER(c.term) IN :terms
            ORDER BY s.id, c.id
            """)
    List<KnownCard> findShared(Collection<String> terms);

    /**
     * Words with this in them, the closest first.
     *
     * @param part in lower case
     */
    @Query(
            """
            SELECT c.term, c.meaningVi, s.deck.id, s.title
            FROM SubmittedCard c JOIN c.submission s
            WHERE s.status = PUBLISHED AND LOCATE(:part, LOWER(c.term)) > 0
            ORDER BY LOCATE(:part, LOWER(c.term)), LENGTH(c.term), LOWER(c.term), c.id
            """)
    List<KnownCard> findSharedWith(String part, Limit limit);

    /** Cards without a level are left out. */
    @Query(
            """
            SELECT c.submission.id, c.level, COUNT(c)
            FROM SubmittedCard c
            WHERE c.submission.id IN :submissionIds AND c.level IS NOT NULL
            GROUP BY c.submission.id, c.level
            """)
    List<LevelCount> countLevels(Collection<UUID> submissionIds);

    /** As {@link #findShared}, with what a new card needs. */
    @Query(
            """
            SELECT c.term, c.meaningVi, c.partOfSpeech, c.ipa
            FROM SubmittedCard c JOIN c.submission s
            WHERE s.status = PUBLISHED AND LOWER(c.term) IN :terms
            ORDER BY s.id, c.id
            """)
    List<SharedMeaning> findMeanings(Collection<String> terms);

    /** Every word of the decks everybody sees, as written there. */
    @Query(
            """
            SELECT DISTINCT c.term, c.ipa
            FROM SubmittedCard c JOIN c.submission s
            WHERE s.status = PUBLISHED
            ORDER BY c.term, c.ipa
            """)
    List<SaidWord> findPublishedWords();
}
