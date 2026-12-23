package com.bandup.modules.content.catalog.service;

import com.bandup.modules.content.catalog.dto.request.CreateUploadRequest;
import com.bandup.modules.content.catalog.dto.request.SaveTestRequest;
import com.bandup.modules.content.catalog.dto.response.TestDraftResponse;
import com.bandup.modules.content.catalog.dto.response.UploadResponse;

import java.util.UUID;

/** Reviewers write tests here. Callers check the content:review permission. */
public interface TestDraftService {
    UploadResponse createUpload(UUID actorId, CreateUploadRequest request);

    TestDraftResponse create(UUID actorId, SaveTestRequest request);

    /** Replaces the whole draft. The last save wins. */
    TestDraftResponse replace(UUID actorId, UUID testId, SaveTestRequest request);

    TestDraftResponse get(UUID testId);
}
