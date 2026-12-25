package com.bandup.modules.content.importing.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.ai.AiServiceAdapter;
import com.bandup.infrastructure.job.JobIds;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.infrastructure.storage.ObjectStorage.StoredObject;
import com.bandup.infrastructure.storage.UploadPolicy;
import com.bandup.modules.billing.api.BillingApi;
import com.bandup.modules.content.catalog.dto.request.SaveTestRequest;
import com.bandup.modules.content.catalog.dto.response.UploadResponse;
import com.bandup.modules.content.catalog.service.TestDraftService;
import com.bandup.modules.content.importing.dto.request.CreateSourceUploadRequest;
import com.bandup.modules.content.importing.dto.request.StartAiImportRequest;
import com.bandup.modules.content.importing.dto.response.AiImportOverviewResponse;
import com.bandup.modules.content.importing.dto.response.AiImportResponse;
import com.bandup.modules.content.importing.dto.response.TestSourceResponse;
import com.bandup.modules.content.importing.entity.ImportFile;
import com.bandup.modules.content.importing.entity.ImportMark;
import com.bandup.modules.content.importing.entity.ImportPage;
import com.bandup.modules.content.importing.entity.TestImport;
import com.bandup.modules.content.importing.enumType.ImportFailure;
import com.bandup.modules.content.importing.enumType.ImportFileRole;
import com.bandup.modules.content.importing.enumType.ImportStatus;
import com.bandup.modules.content.importing.exception.ImportError;
import com.bandup.modules.content.importing.job.AiImportJob;
import com.bandup.modules.content.importing.mapper.AiImportMapper;
import com.bandup.modules.content.importing.repository.ImportFileRepository;
import com.bandup.modules.content.importing.repository.RunningAiWorkRepository;
import com.bandup.modules.content.importing.repository.TestImportRepository;
import com.bandup.modules.content.importing.service.AiImportService;
import com.bandup.modules.content.importing.service.AiWorkService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.jobrunr.jobs.context.JobContext;
import org.jobrunr.scheduling.JobScheduler;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Consumer;
import java.util.function.Function;
import java.util.function.Supplier;

@Slf4j
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AiImportServiceImpl implements AiImportService {
    /** For one file, and for all files of an import together. */
    private static final int MAX_BYTES = 20 << 20;

    private static final UploadPolicy UPLOAD =
            new UploadPolicy(
                    "test-source",
                    Set.of(
                            "application/pdf",
                            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                            "image/jpeg",
                            "image/png",
                            "image/webp"),
                    MAX_BYTES);
    private static final RateLimit UPLOAD_LIMIT = new RateLimit("content-source-upload", 40, 100);

    /** A failed import costs money but no use of the plan, so something else has to end it. */
    private static final RateLimit START_LIMIT = new RateLimit("content-ai-import", 3, 6);

    private static final Duration READ_TTL = Duration.ofHours(1);

    /** Longer than any single step and the pauses between tries. Each step resets the clock. */
    private static final Duration HANGING = Duration.ofMinutes(30);

    TestImportRepository imports;
    ImportFileRepository files;
    RunningAiWorkRepository running;
    AiWorkService work;
    TestDraftService drafts;
    BillingApi billing;
    ObjectStorage storage;
    AiServiceAdapter ai;
    RateLimiter limiter;
    JobScheduler jobs;
    AiImportMapper mapper;
    TransactionTemplate transaction;

    @Override
    public AiImportOverviewResponse overview(UUID actorId, boolean limited) {
        return new AiImportOverviewResponse(
                ai.configured(),
                limited ? billing.access(actorId, BillingApi.TEST_IMPORT) : null,
                imports.findFirstByRequestedByAndExamCodeNotNullAndStatusInOrderByIdDesc(
                                actorId, Set.of(ImportStatus.EXTRACTING, ImportStatus.FAILED))
                        .map(mapper::toResponse)
                        .orElse(null));
    }

    @Override
    public UploadResponse createUpload(UUID actorId, CreateSourceUploadRequest request) {
        limiter.check(UPLOAD_LIMIT, actorId);
        return mapper.toResponse(storage.presignUpload(UPLOAD, actorId, request.contentType()));
    }

    @Override
    public AiImportResponse start(UUID actorId, boolean limited, StartAiImportRequest request) {
        requireReady(actorId, limited);
        var stored = new ArrayList<ImportFile>();
        try {
            // Outside the transaction: copying files can take seconds.
            long size = 0;
            for (var file : request.files()) {
                var object = storage.promote(UPLOAD, actorId, file.uploadKey());
                stored.add(file(file, object));
                size += object.size();
                if (size > MAX_BYTES)
                    throw new ApiException(ImportError.IMPORT_FILES_TOO_LARGE, null);
            }
            var texts = new ArrayList<>(stored);
            pasted(request.text(), ImportFileRole.TEST).ifPresent(texts::add);
            pasted(request.answers(), ImportFileRole.ANSWERS).ifPresent(texts::add);

            return begin(
                    actorId,
                    limited,
                    () -> {
                        imports.deleteFailedOf(actorId);
                        var row = new TestImport();
                        row.setExamCode(request.examCode());
                        row.setTitle(request.title());
                        row.setSourceType(request.sourceType());
                        row.setSourceRef(request.sourceRef());
                        return row;
                    },
                    row -> {
                        for (int i = 0; i < texts.size(); i++) {
                            texts.get(i).setImportJobId(row.getId());
                            texts.get(i).setOrderIndex(i);
                        }
                        files.saveAll(texts);
                    });
        } catch (RuntimeException e) {
            stored.forEach(file -> discard(file.getObjectKey()));
            throw e;
        }
    }

    @Override
    public AiImportResponse get(UUID actorId, UUID importId) {
        return mapper.toResponse(own(actorId, importId));
    }

    @Override
    public AiImportResponse retry(UUID actorId, boolean limited, UUID importId) {
        requireFailed(own(actorId, importId));
        requireReady(actorId, limited);
        return begin(
                actorId,
                limited,
                () -> {
                    var failed = lockedFailed(importId);
                    var row = new TestImport();
                    row.setExamCode(failed.getExamCode());
                    row.setTitle(failed.getTitle());
                    row.setSourceType(failed.getSourceType());
                    row.setSourceRef(failed.getSourceRef());
                    return row;
                },
                row -> {
                    files.handOver(importId, row.getId());
                    imports.deleteById(importId);
                });
    }

    @Override
    public void delete(UUID actorId, UUID importId) {
        own(actorId, importId);
        transaction.executeWithoutResult(status -> imports.delete(lockedFailed(importId)));
    }

    /** What can be refused before anything is stored. */
    private void requireReady(UUID actorId, boolean limited) {
        work.requireBudget();
        if (running.existsById(actorId)) throw new ApiException(ImportError.AI_WORK_RUNNING, null);
        if (limited) drafts.requireRoom(actorId);
    }

    /** The import, its slot and its use of the plan are stored together or not at all. */
    private AiImportResponse begin(
            UUID actorId,
            boolean limited,
            Supplier<TestImport> create,
            Consumer<TestImport> attach) {
        var started =
                transaction.execute(status -> {
                    var row = create.get();
                    row.setStatus(ImportStatus.EXTRACTING);
                    row.setRequestedBy(actorId);
                    row.setQuotaHeld(limited);
                    imports.saveAndFlush(row);
                    work.start(actorId, row.getId());
                    attach.accept(row);
                    files.flush();
                    if (limited) {
                        billing.hold(row.getId(), actorId, BillingApi.TEST_IMPORT);
                        // Last, so a refusal of the plan does not use up a try.
                        limiter.check(START_LIMIT, actorId);
                    }
                    return mapper.toResponse(row);
                });
        // After the commit, or the job could start before its import is there. If this is lost,
        // AiImportTimeoutJob ends the import.
        UUID id = started.id();
        jobs.<AiImportJob>enqueue(
                JobIds.stable("content.ai-import", id), job -> job.run(id, JobContext.Null));
        return started;
    }

    @Override
    public TestSourceResponse source(UUID actorId, UUID testId) {
        drafts.get(actorId, testId);
        return source(
                testId,
                file ->
                        file.getObjectKey() == null
                                ? null
                                : storage.presignRead(file.getObjectKey(), READ_TTL));
    }

    @Override
    public TestSourceResponse submittedSource(UUID testId) {
        drafts.getSubmitted(testId);
        return source(testId, file -> null);
    }

    private TestSourceResponse source(UUID testId, Function<ImportFile, String> url) {
        return imports.findByTestIdAndExamCodeNotNull(testId)
                .map(row ->
                        new TestSourceResponse(
                                files.findByImportJobIdOrderByOrderIndex(row.getId()).stream()
                                        .map(file -> mapper.toResponse(file, url.apply(file)))
                                        .toList(),
                                row.getMarks() == null
                                        ? List.of()
                                        : mapper.toMarks(row.getMarks())))
                .orElseGet(() -> new TestSourceResponse(List.of(), List.of()));
    }

    @Override
    public void complete(UUID importId, SaveTestRequest test, List<ImportMark> marks) {
        var actorId = imports.findById(importId).map(TestImport::getRequestedBy).orElse(null);
        if (actorId == null) return;
        drafts.oneAtATime(
                actorId,
                () ->
                        transaction.execute(status -> {
                            var row = lockedRunning(importId);
                            if (row == null) return null;
                            var draft = drafts.create(actorId, row.isQuotaHeld(), test);
                            row.setTestId(draft.id());
                            row.setMarks(marks);
                            row.setStatus(ImportStatus.COMPLETED);
                            work.end(importId);
                            imports.flush();
                            if (row.isQuotaHeld()) billing.commit(importId);
                            return null;
                        }));
    }

    @Override
    public void fail(UUID importId, ImportFailure error, String file) {
        transaction.executeWithoutResult(status -> fail(lockedRunning(importId), error, file));
    }

    @Override
    public void failHanging() {
        var before = Instant.now().minus(HANGING);
        for (var id : imports.findIdsHangingSince(before))
            transaction.executeWithoutResult(status -> {
                var row = lockedRunning(id);
                // A step may have ended between the two reads.
                if (row != null && row.getUpdatedAt().isBefore(before))
                    fail(row, ImportFailure.TIMEOUT, null);
            });
    }

    private void fail(TestImport row, ImportFailure error, String file) {
        if (row == null) return;
        row.setStatus(ImportStatus.FAILED);
        row.setError(error);
        row.setErrorFile(file);
        work.end(row.getId());
        imports.flush();
        if (row.isQuotaHeld()) billing.release(row.getId());
    }

    private TestImport lockedRunning(UUID importId) {
        return imports.findLockedById(importId)
                .filter(row -> row.getStatus() == ImportStatus.EXTRACTING)
                .orElse(null);
    }

    private TestImport lockedFailed(UUID importId) {
        return requireFailed(
                imports.findLockedById(importId).orElseThrow(AiImportServiceImpl::notFound));
    }

    private static TestImport requireFailed(TestImport row) {
        if (row.getStatus() != ImportStatus.FAILED)
            throw new ApiException(ImportError.IMPORT_NOT_FAILED, null);
        return row;
    }

    private TestImport own(UUID actorId, UUID importId) {
        return imports.findByIdAndRequestedByAndExamCodeNotNull(importId, actorId)
                .orElseThrow(AiImportServiceImpl::notFound);
    }

    private static ImportFile file(StartAiImportRequest.File source, StoredObject object) {
        var file = new ImportFile();
        file.setRole(source.role());
        file.setName(source.name());
        file.setObjectKey(object.key());
        file.setMimeType(object.contentType());
        file.setFromPage(source.fromPage());
        file.setToPage(source.toPage());
        return file;
    }

    private static Optional<ImportFile> pasted(String text, ImportFileRole role) {
        if (text == null || text.isBlank()) return Optional.empty();
        var file = new ImportFile();
        file.setRole(role);
        file.setName("");
        file.setMimeType("text/plain");
        file.setPages(List.of(new ImportPage(1, text, List.of(), false)));
        return Optional.of(file);
    }

    private void discard(String key) {
        try {
            // A lost answer to a commit looks like a failure too.
            if (!files.existsByObjectKey(key)) storage.delete(key);
        } catch (RuntimeException e) {
            log.warn("Could not delete an unused source file: {}", e.getClass().getName());
        }
    }

    private static ApiException notFound() {
        return new ApiException(CommonError.NOT_FOUND, null);
    }
}
