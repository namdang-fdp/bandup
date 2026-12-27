package com.bandup.modules.content.catalog.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.modules.content.catalog.dto.response.PreviousTestResponse;
import com.bandup.modules.content.catalog.entity.ExamTest;
import com.bandup.modules.content.catalog.entity.TestContent;
import com.bandup.modules.content.catalog.entity.TestSnapshot;
import com.bandup.modules.content.catalog.enumType.TestStatus;
import com.bandup.modules.content.catalog.mapper.TestMapper;
import com.bandup.modules.content.catalog.repository.ExamTestRepository;
import com.bandup.modules.content.catalog.repository.TestSnapshotRepository;
import com.bandup.modules.content.catalog.service.ExamSealService;
import com.bandup.modules.content.catalog.service.TestDraftService;
import com.bandup.modules.content.catalog.service.TestSnapshotService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TestSnapshotServiceImpl implements TestSnapshotService {
    private static final int KEPT = 2;
    private static final Duration READ_TTL = Duration.ofHours(1);

    TestSnapshotRepository snapshots;
    ExamTestRepository tests;
    ExamSealService seals;
    TestDraftService drafts;
    ObjectStorage storage;
    TestMapper mapper;

    @Override
    @Transactional
    public void take(ExamTest test) {
        var content = mapper.toContent(test);
        snapshots.saveAndFlush(new TestSnapshot(test.getId(), content, objectKeys(content)));
        drop(snapshots.findByTestIdOrderByIdDesc(test.getId()).stream().skip(KEPT).toList());
    }

    @Override
    @Transactional
    public void discardWithdrawn(UUID testId) {
        var kept = snapshots.findByTestIdOrderByIdDesc(testId);
        if (kept.size() > 1) drop(kept.subList(0, 1));
    }

    @Override
    @Transactional
    public void clear(UUID testId) {
        drop(snapshots.findByTestIdOrderByIdDesc(testId));
    }

    @Override
    @Transactional(readOnly = true)
    public PreviousTestResponse previous(UUID actorId, UUID testId) {
        var test =
                tests.findById(testId)
                        .filter(t -> t.getStatus() != TestStatus.DRAFT)
                        .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
        seals.checkUntilSpoken(actorId, testId);
        // While a test is in review, the newest snapshot is the test itself.
        var submission =
                test.getStatus() != TestStatus.IN_REVIEW
                        ? null
                        : snapshots.findByTestIdOrderByIdDesc(testId).stream()
                                .skip(1)
                                .findFirst()
                                .map(s -> version(s.getContent(), s.getCreatedAt()))
                                .orElse(null);
        var original =
                test.getDerivedFromTestId() == null
                        ? null
                        : tests.findById(test.getDerivedFromTestId())
                                .map(t -> version(mapper.toContent(t), t.getPublishedAt()))
                                .orElse(null);
        return new PreviousTestResponse(submission, original);
    }

    private PreviousTestResponse.Version version(TestContent content, Instant at) {
        return mapper.toVersion(content, at, key -> storage.presignRead(key, READ_TTL));
    }

    private void drop(List<TestSnapshot> dropped) {
        Set<String> keys =
                dropped.stream()
                        .flatMap(snapshot -> snapshot.getObjectKeys().stream())
                        .collect(Collectors.toSet());
        snapshots.deleteAll(dropped);
        if (keys.isEmpty()) return;
        TransactionSynchronizationManager.registerSynchronization(
                new TransactionSynchronization() {
                    @Override
                    public void afterCommit() {
                        drafts.deleteUnused(keys);
                    }
                });
    }

    private static Set<String> objectKeys(TestContent content) {
        return content.sections().stream()
                .flatMap(section ->
                        Stream.concat(
                                section.media().stream(),
                                section.groups().stream()
                                        .flatMap(group ->
                                                Stream.concat(
                                                        group.media().stream(),
                                                        group.questions().stream()
                                                                .flatMap(question ->
                                                                        question
                                                                                .media()
                                                                                .stream())))))
                .map(TestContent.Media::objectKey)
                .collect(Collectors.toSet());
    }
}
