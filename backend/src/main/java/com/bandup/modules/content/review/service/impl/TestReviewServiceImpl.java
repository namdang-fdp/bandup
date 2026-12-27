package com.bandup.modules.content.review.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.modules.content.catalog.service.TestDraftService;
import com.bandup.modules.content.catalog.service.TestPublishingService;
import com.bandup.modules.content.event.TestArchivedEvent;
import com.bandup.modules.content.event.TestPublishedEvent;
import com.bandup.modules.content.event.TestReturnedEvent;
import com.bandup.modules.content.review.dto.response.TestReviewResponse;
import com.bandup.modules.content.review.entity.TestReview;
import com.bandup.modules.content.review.enumType.ReviewAction;
import com.bandup.modules.content.review.exception.ReviewError;
import com.bandup.modules.content.review.mapper.TestReviewMapper;
import com.bandup.modules.content.review.repository.TestReviewRepository;
import com.bandup.modules.content.review.service.TestReviewService;
import com.bandup.modules.identity.api.IdentityApi;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TestReviewServiceImpl implements TestReviewService {
    TestPublishingService publishing;
    TestDraftService drafts;
    TestReviewRepository reviews;
    TestReviewMapper mapper;
    IdentityApi identity;
    ApplicationEventPublisher events;

    @Override
    @Transactional
    public TestReviewResponse submit(UUID actorId, UUID testId) {
        publishing.submit(actorId, testId);
        return record(testId, ReviewAction.SUBMIT, actorId, null);
    }

    @Override
    @Transactional
    public TestReviewResponse withdraw(UUID actorId, UUID testId) {
        publishing.withdraw(actorId, testId);
        return record(testId, ReviewAction.WITHDRAW, actorId, null);
    }

    @Override
    @Transactional
    public TestReviewResponse requestChanges(
            UUID actorId, UUID testId, UUID submissionId, String note, UUID packageId) {
        var test = publishing.returnToDraft(testId);
        requireNewest(testId, submissionId);
        var step = record(testId, ReviewAction.REQUEST_CHANGES, actorId, note);
        events.publishEvent(
                new TestReturnedEvent(
                        step.id(),
                        testId,
                        test.getCreatedBy(),
                        test.getTitle(),
                        note,
                        actorId.equals(test.getCreatedBy()),
                        step.createdAt(),
                        packageId));
        return step;
    }

    @Override
    @Transactional
    public TestReviewResponse publish(
            UUID actorId, boolean ownAllowed, UUID testId, UUID submissionId, UUID packageId) {
        var test = publishing.publish(actorId, testId, ownAllowed);
        requireNewest(testId, submissionId);
        var step = record(testId, ReviewAction.PUBLISH, actorId, null);
        events.publishEvent(
                new TestPublishedEvent(
                        step.id(),
                        testId,
                        test.getCreatedBy(),
                        test.getTitle(),
                        actorId.equals(test.getCreatedBy()),
                        step.createdAt(),
                        packageId));
        return step;
    }

    @Override
    @Transactional
    public TestReviewResponse archive(UUID actorId, UUID testId, String note, UUID packageId) {
        var test = publishing.archive(testId);
        var step = record(testId, ReviewAction.ARCHIVE, actorId, note);
        events.publishEvent(
                new TestArchivedEvent(
                        step.id(),
                        testId,
                        test.getCreatedBy(),
                        test.getTitle(),
                        note,
                        actorId.equals(test.getCreatedBy()),
                        step.createdAt(),
                        packageId));
        return step;
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, UUID> submissions(Collection<UUID> testIds) {
        return reviews.findByTestIdInAndActionOrderById(testIds, ReviewAction.SUBMIT).stream()
                .collect(
                        Collectors.toMap(
                                TestReview::getTestId, TestReview::getId, (older, newer) -> newer));
    }

    @Override
    @Transactional(readOnly = true)
    public List<TestReviewResponse> myHistory(UUID actorId, UUID testId) {
        drafts.get(actorId, testId); // Answers NOT_FOUND for a test the caller may not see.
        // Authors do not learn who reviewed them.
        return reviews.findByTestIdOrderById(testId).stream()
                .map(step -> mapper.toResponse(step, null))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<TestReviewResponse> history(UUID actorId, UUID testId) {
        drafts.getSubmitted(actorId, testId);
        var steps = reviews.findByTestIdOrderById(testId);
        var names = identity.displayNames(steps.stream().map(TestReview::getActorId).toList());
        return steps.stream()
                .map(step -> mapper.toResponse(step, names.get(step.getActorId())))
                .toList();
    }

    /**
     * Call it after the step that locks the test, so no newer submission can appear; throwing
     * undoes that step.
     */
    private void requireNewest(UUID testId, UUID submissionId) {
        reviews.findFirstByTestIdAndActionOrderByIdDesc(testId, ReviewAction.SUBMIT)
                .filter(last -> last.getId().equals(submissionId))
                .orElseThrow(() -> new ApiException(ReviewError.SUBMISSION_OUTDATED, null));
    }

    private TestReviewResponse record(UUID testId, ReviewAction action, UUID actorId, String note) {
        // Flushed, so the response carries the time the database keeps.
        return mapper.toResponse(
                reviews.saveAndFlush(new TestReview(testId, action, actorId, note)), null);
    }
}
