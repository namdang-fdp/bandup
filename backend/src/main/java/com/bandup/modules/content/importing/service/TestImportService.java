package com.bandup.modules.content.importing.service;

import com.bandup.modules.content.catalog.dto.request.SaveTestRequest;
import com.bandup.modules.content.catalog.service.TestDraftService;
import com.bandup.modules.content.importing.dto.response.ImportTestResponse;

import java.util.UUID;

/** Callers check the content:write permission. */
public interface TestImportService {
    /**
     * Creates a draft, or returns the test the author already got from the same content, as it is
     * now. Files cannot be imported: attach them to the draft.
     *
     * @param limited see {@link TestDraftService}
     */
    ImportTestResponse importTest(UUID actorId, boolean limited, SaveTestRequest request);
}
