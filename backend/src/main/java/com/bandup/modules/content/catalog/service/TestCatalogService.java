package com.bandup.modules.content.catalog.service;

import com.bandup.modules.content.catalog.dto.request.ListTestsRequest;
import com.bandup.modules.content.catalog.dto.response.TestOverviewResponse;
import com.bandup.modules.content.catalog.dto.response.TestPaperResponse;
import com.bandup.modules.content.catalog.dto.response.TestSummaryResponse;

import org.springframework.data.domain.Page;

import java.util.UUID;

/** Published tests as learners see them. A test that was never published does not exist here. */
public interface TestCatalogService {
    /** Newest first, without archived versions. */
    Page<TestSummaryResponse> list(ListTestsRequest request);

    TestOverviewResponse overview(UUID testId);

    /**
     * The questions, without answers. It has no route: callers must first check that the learner
     * started this test.
     */
    TestPaperResponse paper(UUID testId);
}
