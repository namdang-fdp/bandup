package com.bandup.modules.content.importing.service;

import com.bandup.modules.content.catalog.dto.request.SaveTestRequest;
import com.bandup.modules.content.catalog.dto.response.UploadResponse;
import com.bandup.modules.content.catalog.service.TestDraftService;
import com.bandup.modules.content.importing.dto.request.CreateSourceUploadRequest;
import com.bandup.modules.content.importing.dto.request.StartAiImportRequest;
import com.bandup.modules.content.importing.dto.response.AiImportOverviewResponse;
import com.bandup.modules.content.importing.dto.response.AiImportResponse;
import com.bandup.modules.content.importing.dto.response.TestSourceResponse;
import com.bandup.modules.content.importing.entity.ImportMark;
import com.bandup.modules.content.importing.enumType.ImportFailure;

import java.util.List;
import java.util.UUID;

/**
 * Reads a test from files with AI. Callers check the content:write permission. An import that is
 * not yours, or came as JSON, answers NOT_FOUND. For {@code limited} see {@link TestDraftService}.
 */
public interface AiImportService {
    AiImportOverviewResponse overview(UUID actorId, boolean limited);

    UploadResponse createUpload(UUID actorId, CreateSourceUploadRequest request);

    /** Holds one use of the plan of a limited user. It comes back when the import fails. */
    AiImportResponse start(UUID actorId, boolean limited, StartAiImportRequest request);

    AiImportResponse get(UUID actorId, UUID importId);

    /** A new import of the files a failed one leaves behind. Holds a use again. */
    AiImportResponse retry(UUID actorId, boolean limited, UUID importId);

    /** Forgets a failed import and its files. */
    void delete(UUID actorId, UUID importId);

    /** What AI read the test from, for its author. */
    TestSourceResponse source(UUID actorId, UUID testId);

    /** All text of a submitted test, for its reviewer, who gets no files. */
    TestSourceResponse submittedSource(UUID actorId, UUID testId);

    // For the jobs. Whoever comes first ends an import, later calls do nothing.

    /** Creates the draft and uses up the use, both or none. */
    void complete(UUID importId, SaveTestRequest test, List<ImportMark> marks);

    void fail(UUID importId, ImportFailure error, String file);

    /** Fails imports that showed no sign of life for a while. */
    void failHanging();
}
