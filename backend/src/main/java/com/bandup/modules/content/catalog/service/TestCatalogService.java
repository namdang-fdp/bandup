package com.bandup.modules.content.catalog.service;

import com.bandup.modules.content.catalog.dto.request.ListTestsRequest;
import com.bandup.modules.content.catalog.dto.response.TestOverviewResponse;
import com.bandup.modules.content.catalog.dto.response.TestPartsResponse;
import com.bandup.modules.content.catalog.dto.response.TestSampleResponse;
import com.bandup.modules.content.catalog.dto.response.TestSummaryResponse;
import com.bandup.modules.content.catalog.entity.TestContent;
import com.bandup.modules.content.catalog.enumType.ExamCode;

import org.springframework.data.domain.Page;

import java.util.List;
import java.util.UUID;

/** Published tests as learners see them. A test that was never published does not exist here. */
public interface TestCatalogService {
    /** Newest first, without archived versions. */
    Page<TestSummaryResponse> list(ListTestsRequest request);

    TestOverviewResponse overview(UUID testId);

    /** Every open test of the exam, newest first, without repeated ones. */
    List<TestPartsResponse> parts(ExamCode examCode, boolean speaking);

    /** Open tests that have this part, newest first, at most 20. */
    List<TestSampleResponse> samples(ExamCode examCode, String partCode, String title);

    /** Up to {@code count} open tests with this part, by chance. None was written by AI. */
    List<UUID> pickSamples(ExamCode examCode, String partCode, int count);

    /** This part of each test, in the order asked. NOT_FOUND when a test does not have it. */
    List<TestContent.Section> sections(ExamCode examCode, String partCode, List<UUID> testIds);
}
