package com.bandup.modules.content.catalog.service;

import com.bandup.modules.content.catalog.dto.request.CreateUploadRequest;
import com.bandup.modules.content.catalog.dto.request.ListManagedTestsRequest;
import com.bandup.modules.content.catalog.dto.request.SaveTestRequest;
import com.bandup.modules.content.catalog.dto.response.ManagedTestResponse;
import com.bandup.modules.content.catalog.dto.response.TestDraftResponse;
import com.bandup.modules.content.catalog.dto.response.UploadResponse;

import org.springframework.data.domain.Page;

import java.util.UUID;

/**
 * Authors only reach their own tests: any other id answers NOT_FOUND. Callers check permissions.
 */
public interface TestDraftService {
    UploadResponse createUpload(UUID actorId, CreateUploadRequest request);

    TestDraftResponse create(UUID actorId, SaveTestRequest request);

    /** Replaces the whole draft. The last save wins. */
    TestDraftResponse replace(UUID actorId, UUID testId, SaveTestRequest request);

    TestDraftResponse get(UUID actorId, UUID testId);

    Page<ManagedTestResponse> listMine(UUID actorId, ListManagedTestsRequest request);

    /** For reviewers: any test but a draft. */
    TestDraftResponse getSubmitted(UUID testId);

    /** For reviewers: every test but drafts. */
    Page<ManagedTestResponse> listSubmitted(ListManagedTestsRequest request);
}
