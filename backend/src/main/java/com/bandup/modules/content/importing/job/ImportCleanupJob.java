package com.bandup.modules.content.importing.job;

import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.modules.content.importing.entity.ImportFile;
import com.bandup.modules.content.importing.repository.ImportFileRepository;
import com.bandup.modules.content.importing.repository.TestImportRepository;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.jobrunr.jobs.annotations.Job;
import org.jobrunr.jobs.annotations.Recurring;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;

/**
 * Keeps what /privacy promises: files go with their draft or after 30 days, their text once the
 * test is published. The database cannot delete stored objects, so a deleted import leaves its
 * files behind for this job.
 */
@Slf4j
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ImportCleanupJob {
    private static final Duration FILE_AGE = Duration.ofDays(30);

    /** A failed import only waits to be tried again. */
    private static final Duration FAILED_AGE = Duration.ofDays(7);

    ImportFileRepository files;
    TestImportRepository imports;
    ObjectStorage storage;

    @Recurring(id = "content.clean-up-imports", interval = "${bandup.content.import-interval:PT5M}")
    @Job(name = "Delete files and texts of imports")
    public void run() {
        var now = Instant.now();
        files.forgetTextOfPublishedTests();
        imports.forgetMarksOfPublishedTests();
        imports.deleteFailedBefore(now.minus(FAILED_AGE));
        for (var file : files.findByImportJobIdNull()) if (deleteObject(file)) files.delete(file);
        for (var file : files.findByObjectKeyNotNullAndCreatedAtBefore(now.minus(FILE_AGE)))
            if (deleteObject(file)) files.forgetObject(file.getId());
    }

    /** The object first: a row without an object is found again, an object without a row is not. */
    private boolean deleteObject(ImportFile file) {
        try {
            if (file.getObjectKey() != null) storage.delete(file.getObjectKey());
            return true;
        } catch (RuntimeException e) {
            log.warn("Could not delete source file {}: {}", file.getId(), e.getClass().getName());
            return false;
        }
    }
}
