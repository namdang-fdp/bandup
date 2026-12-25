package com.bandup.modules.practice.listening.repository;

import com.bandup.modules.practice.listening.entity.PracticeTotal;
import com.bandup.modules.practice.listening.entity.SentencePractice;
import com.bandup.modules.practice.listening.enumType.PracticeKind;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SentencePracticeRepository extends JpaRepository<SentencePractice, UUID> {
    List<SentencePractice> findByUserIdAndClipId(UUID userId, UUID clipId);

    /**
     * Two tries at the same moment follow each other, so neither the count nor the best is lost.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<SentencePractice> findLockedByUserIdAndClipIdAndKindAndSentenceIndex(
            UUID userId, UUID clipId, PracticeKind kind, int sentenceIndex);

    @Query(
            """
            SELECT p.clipId, p.kind, COUNT(p), MAX(p.updatedAt) FROM SentencePractice p
            WHERE p.userId = :userId AND p.clipId IN :clipIds
            GROUP BY p.clipId, p.kind
            """)
    List<PracticeTotal> count(UUID userId, Collection<UUID> clipIds);

    @Modifying
    @Query("DELETE FROM SentencePractice p WHERE p.clipId = :clipId")
    void deleteAllOf(UUID clipId);
}
