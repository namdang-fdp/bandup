package com.bandup.modules.content.importing.repository;

import com.bandup.modules.content.importing.entity.ImportFile;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ImportFileRepository extends JpaRepository<ImportFile, UUID> {
    List<ImportFile> findByImportJobIdOrderByOrderIndex(UUID importJobId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<ImportFile> findLockedById(UUID id);

    boolean existsByObjectKey(String objectKey);

    @Modifying
    @Query("UPDATE ImportFile f SET f.importJobId = :next WHERE f.importJobId = :previous")
    void handOver(UUID previous, UUID next);

    /** Those whose import is gone. */
    List<ImportFile> findByImportJobIdNull();

    List<ImportFile> findByObjectKeyNotNullAndCreatedAtBefore(Instant before);

    /** Nobody reviews a published test any more. */
    @Modifying
    @Transactional
    @Query(
            """
            UPDATE ImportFile f SET f.pages = NULL
            WHERE f.pages IS NOT NULL
              AND f.importJobId IN (SELECT i.id FROM TestImport i, ExamTest t
                                    WHERE t.id = i.testId AND t.status IN (PUBLISHED, ARCHIVED))
            """)
    void forgetTextOfPublishedTests();

    @Modifying
    @Transactional
    @Query("UPDATE ImportFile f SET f.objectKey = NULL WHERE f.id = :id")
    void forgetObject(UUID id);
}
