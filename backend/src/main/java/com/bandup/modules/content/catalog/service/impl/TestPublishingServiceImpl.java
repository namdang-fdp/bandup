package com.bandup.modules.content.catalog.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.modules.content.catalog.dto.response.TestDraftResponse;
import com.bandup.modules.content.catalog.entity.ExamTest;
import com.bandup.modules.content.catalog.enumType.TestStatus;
import com.bandup.modules.content.catalog.exception.CatalogError;
import com.bandup.modules.content.catalog.policy.ExamPolicy;
import com.bandup.modules.content.catalog.repository.ExamTestRepository;
import com.bandup.modules.content.catalog.service.TestDraftService;
import com.bandup.modules.content.catalog.service.TestPublishingService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Predicate;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TestPublishingServiceImpl implements TestPublishingService {
    ExamTestRepository tests;
    TestDraftService drafts;
    List<ExamPolicy> policies;

    @Override
    @Transactional
    public void publish(UUID testId) {
        // Always lock the new version before the old one, so two publications cannot deadlock.
        var test = lock(testId);
        if (test.getStatus() != TestStatus.DRAFT && test.getStatus() != TestStatus.IN_REVIEW)
            throw new ApiException(CatalogError.TEST_NOT_EDITABLE, null);
        var problems = ExamPolicy.of(policies, test.getExamCode()).validate(test);
        if (!problems.isEmpty())
            throw new ApiException(CatalogError.TEST_INVALID, Map.of("problems", problems));
        if (test.getDerivedFromTestId() != null) {
            var original = lock(test.getDerivedFromTestId());
            if (original.getStatus() != TestStatus.PUBLISHED)
                throw new ApiException(CatalogError.TEST_OUTDATED, null);
            original.setStatus(TestStatus.ARCHIVED);
        }
        test.setStatus(TestStatus.PUBLISHED);
        test.setPublishedAt(Instant.now());
    }

    @Override
    @Transactional
    public TestDraftResponse createRevision(UUID actorId, UUID testId) {
        return revise(actorId, testId, test -> test.getCreatedBy().equals(actorId));
    }

    @Override
    @Transactional
    public TestDraftResponse reviseAny(UUID actorId, UUID testId) {
        return revise(actorId, testId, test -> test.getStatus() != TestStatus.DRAFT);
    }

    private TestDraftResponse revise(UUID actorId, UUID testId, Predicate<ExamTest> visible) {
        var original =
                tests.findById(testId)
                        .filter(visible)
                        .orElseThrow(TestPublishingServiceImpl::notFound);
        if (original.getStatus() != TestStatus.PUBLISHED)
            throw new ApiException(CatalogError.TEST_NOT_EDITABLE, null);
        drafts.requireRoom(actorId);
        return drafts.get(actorId, tests.saveAndFlush(original.revise(actorId)).getId());
    }

    private ExamTest lock(UUID testId) {
        return tests.findLockedById(testId).orElseThrow(TestPublishingServiceImpl::notFound);
    }

    private static ApiException notFound() {
        return new ApiException(CommonError.NOT_FOUND, null);
    }
}
