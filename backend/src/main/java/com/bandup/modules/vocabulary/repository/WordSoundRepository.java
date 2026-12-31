package com.bandup.modules.vocabulary.repository;

import com.bandup.modules.vocabulary.entity.WordSound;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WordSoundRepository extends JpaRepository<WordSound, WordSound.Key> {
    /** Those that have a file. Give the terms in lower case. */
    @Query("SELECT w FROM WordSound w WHERE w.key.term IN :terms AND w.soundId IS NOT NULL")
    List<WordSound> findReady(Collection<String> terms);

    boolean existsBySoundId(UUID soundId);

    /** A new row, unless somebody was faster. */
    @Modifying
    @Query(
            """
            INSERT INTO WordSound (key.term, key.said, status, makingId, makingVoice, tries)
            VALUES (:term, :said, PENDING, :id, :voice, 0)
            ON CONFLICT DO NOTHING
            """)
    void insert(String term, String said, UUID id, String voice);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<WordSound> findLockedByKey(WordSound.Key key);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<WordSound> findLockedByMakingId(UUID makingId);
}
