package com.bandup.modules.content.importing.repository;

import com.bandup.modules.content.importing.entity.TestImport;
import com.bandup.modules.content.importing.enumType.ImportStatus;
import com.bandup.modules.content.importing.enumType.ImportStep;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TestImportRepository extends JpaRepository<TestImport, UUID> {
    Optional<TestImport> findByRequestedByAndContentHash(UUID requestedBy, String contentHash);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<TestImport> findLockedById(UUID id);

    /** Imports by AI only. */
    Optional<TestImport> findByIdAndRequestedByAndExamCodeNotNull(UUID id, UUID requestedBy);

    Optional<TestImport> findFirstByRequestedByAndExamCodeNotNullAndStatusInOrderByIdDesc(
            UUID requestedBy, Collection<ImportStatus> statuses);

    Optional<TestImport> findByTestIdAndExamCodeNotNull(UUID testId);

    /** Returns 0 when the import is no longer running. Every step shows that it is alive. */
    @Modifying
    @Transactional
    @Query(
            """
            UPDATE TestImport i
            SET i.step = :step, i.stepsDone = :done, i.stepsTotal = :total, i.updatedAt = :now
            WHERE i.id = :id AND i.status = EXTRACTING
            """)
    int progress(UUID id, ImportStep step, int done, int total, Instant now);

    @Query("SELECT i.id FROM TestImport i WHERE i.status = EXTRACTING AND i.updatedAt < :before")
    List<UUID> findIdsHangingSince(Instant before);

    @Modifying
    @Query("DELETE FROM TestImport i WHERE i.requestedBy = :userId AND i.status = FAILED")
    void deleteFailedOf(UUID userId);

    @Modifying
    @Transactional
    @Query("DELETE FROM TestImport i WHERE i.status = FAILED AND i.updatedAt < :before")
    void deleteFailedBefore(Instant before);

    @Modifying
    @Transactional
    @Query(
            """
            UPDATE TestImport i SET i.marks = NULL
            WHERE i.marks IS NOT NULL
              AND i.testId IN (SELECT t.id FROM ExamTest t WHERE t.status IN (PUBLISHED, ARCHIVED))
            """)
    void forgetMarksOfPublishedTests();
}
