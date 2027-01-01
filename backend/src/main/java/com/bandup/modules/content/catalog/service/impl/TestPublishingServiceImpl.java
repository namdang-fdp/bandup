package com.bandup.modules.content.catalog.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.modules.content.catalog.dto.request.UpdatePartRequest;
import com.bandup.modules.content.catalog.dto.response.TestDraftResponse;
import com.bandup.modules.content.catalog.entity.ExamTest;
import com.bandup.modules.content.catalog.enumType.TestStatus;
import com.bandup.modules.content.catalog.exception.CatalogError;
import com.bandup.modules.content.catalog.policy.ExamPolicy;
import com.bandup.modules.content.catalog.policy.QuestionPrintPolicy;
import com.bandup.modules.content.catalog.repository.ExamTestRepository;
import com.bandup.modules.content.catalog.service.TestDraftService;
import com.bandup.modules.content.catalog.service.TestPublishingService;
import com.bandup.modules.content.catalog.service.TestSnapshotService;
import com.bandup.modules.content.event.PartUpdatedEvent;
import com.bandup.modules.content.review.enumType.ReviewAction;
import com.bandup.modules.control.api.ControlApi;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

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
    TestSnapshotService snapshots;
    ControlApi control;
    ApplicationEventPublisher events;
    List<ExamPolicy> policies;
    TransactionTemplate transaction;

    @Override
    @Transactional
    public void submit(UUID actorId, UUID testId) {
        var test = lock(testId);
        if (!test.getCreatedBy().equals(actorId)) throw notFound();
        requireStatus(test, TestStatus.DRAFT);
        requireValid(test);
        test.setStatus(TestStatus.IN_REVIEW);
        snapshots.take(test);
    }

    @Override
    @Transactional
    public void withdraw(UUID actorId, UUID testId) {
        var test = lock(testId);
        if (!test.getCreatedBy().equals(actorId)) throw notFound();
        requireStatus(test, TestStatus.IN_REVIEW);
        test.setStatus(TestStatus.DRAFT);
        snapshots.discardWithdrawn(testId);
    }

    @Override
    @Transactional
    public ExamTest returnToDraft(UUID testId) {
        var test = lock(testId);
        requireInReview(test);
        test.setStatus(TestStatus.DRAFT);
        return test;
    }

    @Override
    @Transactional
    public ExamTest archive(UUID testId) {
        var test = lock(testId);
        requireStatus(test, TestStatus.PUBLISHED);
        test.setStatus(TestStatus.ARCHIVED);
        return test;
    }

    @Override
    @Transactional
    public void updatePart(UUID actorId, UUID testId, UUID sectionId, UpdatePartRequest request) {
        var test = lock(testId);
        if (test.getStatus() != TestStatus.PUBLISHED) throw notFound();
        var section =
                test.getSections().stream()
                        .filter(part -> part.getId().equals(sectionId))
                        .findFirst()
                        .orElseThrow(TestPublishingServiceImpl::notFound);
        section.setTitle(request.title());
        section.setTopic(request.topic());
        control.record(actorId, "PART_UPDATED", testId, section.getPartCode());
        events.publishEvent(new PartUpdatedEvent(testId));
    }

    @Override
    @Transactional
    public ExamTest publish(UUID actorId, UUID testId, boolean ownAllowed) {
        // Always lock the new version before the old one, so two publications cannot deadlock.
        var test = lock(testId);
        requireInReview(test);
        if (!ownAllowed && test.getCreatedBy().equals(actorId))
            throw new ApiException(CatalogError.OWN_TEST, null);
        requireValid(test);
        if (test.getDerivedFromTestId() != null) {
            var original = lock(test.getDerivedFromTestId());
            if (original.getStatus() != TestStatus.PUBLISHED)
                throw new ApiException(CatalogError.TEST_OUTDATED, null);
            original.setStatus(TestStatus.ARCHIVED);
        }
        test.setStatus(TestStatus.PUBLISHED);
        test.setPublishedAt(Instant.now());
        test.setPrints(QuestionPrintPolicy.prints(test), QuestionPrintPolicy.VERSION);
        snapshots.clear(testId);
        return test;
    }

    @Override
    public TestDraftResponse createRevision(UUID actorId, boolean limited, UUID testId) {
        return revise(actorId, limited, testId, test -> test.getCreatedBy().equals(actorId));
    }

    @Override
    public TestDraftResponse reviseAny(UUID actorId, boolean limited, UUID testId) {
        return revise(actorId, limited, testId, test -> test.getStatus() != TestStatus.DRAFT);
    }

    private TestDraftResponse revise(
            UUID actorId, boolean limited, UUID testId, Predicate<ExamTest> visible) {
        return drafts.oneAtATime(
                actorId,
                () -> transaction.execute(status -> copy(actorId, limited, testId, visible)));
    }

    private TestDraftResponse copy(
            UUID actorId, boolean limited, UUID testId, Predicate<ExamTest> visible) {
        var original =
                tests.findById(testId)
                        .filter(visible)
                        .orElseThrow(TestPublishingServiceImpl::notFound);
        requireStatus(original, TestStatus.PUBLISHED);
        if (limited) drafts.requireRoom(actorId);
        return drafts.get(actorId, tests.saveAndFlush(original.revise(actorId)).getId());
    }

    private ExamTest lock(UUID testId) {
        return tests.findLockedById(testId).orElseThrow(TestPublishingServiceImpl::notFound);
    }

    /** Tells a reviewer who still has the test open why it is gone. */
    private void requireInReview(ExamTest test) {
        if (test.getStatus() == TestStatus.DRAFT
                && tests.findLastReviews(List.of(test.getId())).stream()
                        .anyMatch(last -> last.getAction() == ReviewAction.WITHDRAW))
            throw new ApiException(CatalogError.TEST_WITHDRAWN, null);
        requireStatus(test, TestStatus.IN_REVIEW);
    }

    private static void requireStatus(ExamTest test, TestStatus expected) {
        if (test.getStatus() != expected)
            throw new ApiException(CatalogError.TEST_NOT_EDITABLE, null);
    }

    private void requireValid(ExamTest test) {
        var problems = ExamPolicy.of(policies, test.getExamCode()).validate(test);
        if (!problems.isEmpty())
            throw new ApiException(CatalogError.TEST_INVALID, Map.of("problems", problems));
    }

    private static ApiException notFound() {
        return new ApiException(CommonError.NOT_FOUND, null);
    }
}
