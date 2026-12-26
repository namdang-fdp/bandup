package com.bandup.modules.content.generation.repository;

import com.bandup.modules.content.generation.entity.GenerationAudio;
import com.bandup.modules.content.generation.enumType.GenerationAudioKind;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface GenerationAudioRepository extends JpaRepository<GenerationAudio, UUID> {
    List<GenerationAudio> findByGenerationIdAndKindOrderByOrderIndex(
            UUID generationId, GenerationAudioKind kind);

    /** Call it before giving away a link to write: the row must outlive the link. */
    @Modifying
    @Transactional
    @Query("UPDATE GenerationAudio a SET a.updatedAt = :now WHERE a.id = :id")
    void touch(UUID id, Instant now);

    @Modifying
    @Transactional
    @Query("UPDATE GenerationAudio a SET a.sizeBytes = :size WHERE a.id = :id")
    void stored(UUID id, long size);

    /** To have everything read again. */
    @Modifying
    @Transactional
    @Query("UPDATE GenerationAudio a SET a.sizeBytes = NULL WHERE a.generationId = :generationId")
    void forgetStored(UUID generationId);

    /** Nobody works with them any more, and no link to write to them is open. */
    @Query(
            """
            SELECT a FROM GenerationAudio a
            WHERE a.updatedAt < :before
              AND (a.generationId IS NULL
                   OR a.generationId IN (SELECT g.id FROM TestGeneration g WHERE g.status = COMPLETED))
            """)
    List<GenerationAudio> findUseless(Instant before);
}
