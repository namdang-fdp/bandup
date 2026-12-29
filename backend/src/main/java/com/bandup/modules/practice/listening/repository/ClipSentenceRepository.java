package com.bandup.modules.practice.listening.repository;

import com.bandup.modules.practice.listening.entity.ClipSentence;
import com.bandup.modules.practice.listening.entity.SentenceTotal;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ClipSentenceRepository extends JpaRepository<ClipSentence, UUID> {
    List<ClipSentence> findByClipIdOrderBySentenceIndex(UUID clipId);

    List<ClipSentence> findByClipIdAndTranslationIsNullOrderBySentenceIndex(UUID clipId);

    int countByClipIdAndTranslationIsNull(UUID clipId);

    Optional<ClipSentence> findByClipIdAndSentenceIndex(UUID clipId, int sentenceIndex);

    @Query(
            """
            SELECT s.clipId, COUNT(s) FROM ClipSentence s
            WHERE s.clipId IN :clipIds
            GROUP BY s.clipId
            """)
    List<SentenceTotal> count(Collection<UUID> clipIds);

    /** Runs at once, so new sentences may take the same places in this transaction. */
    @Modifying
    @Query("DELETE FROM ClipSentence s WHERE s.clipId = :clipId")
    void deleteAllOf(UUID clipId);
}
