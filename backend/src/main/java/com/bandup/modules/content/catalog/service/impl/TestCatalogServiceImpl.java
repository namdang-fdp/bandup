package com.bandup.modules.content.catalog.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.modules.content.catalog.dto.request.ListTestsRequest;
import com.bandup.modules.content.catalog.dto.response.TestOverviewResponse;
import com.bandup.modules.content.catalog.dto.response.TestSampleResponse;
import com.bandup.modules.content.catalog.dto.response.TestSummaryResponse;
import com.bandup.modules.content.catalog.entity.ExamTest;
import com.bandup.modules.content.catalog.entity.TestContent;
import com.bandup.modules.content.catalog.entity.TestSection;
import com.bandup.modules.content.catalog.enumType.ExamCode;
import com.bandup.modules.content.catalog.mapper.TestMapper;
import com.bandup.modules.content.catalog.repository.ExamTestRepository;
import com.bandup.modules.content.catalog.repository.MediaAssetRepository;
import com.bandup.modules.content.catalog.service.TestCatalogService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TestCatalogServiceImpl implements TestCatalogService {
    private static final int MAX_SAMPLES = 20;

    private static final Duration READ_TTL = Duration.ofHours(1);

    ExamTestRepository tests;
    MediaAssetRepository media;
    ObjectStorage storage;
    TestMapper mapper;

    @Override
    @Transactional(readOnly = true)
    public Page<TestSummaryResponse> list(ListTestsRequest request) {
        var found =
                tests.findPublished(
                        request.examCode(),
                        request.kind(),
                        request.skill(),
                        request.topic(),
                        request.difficulty(),
                        request.title(),
                        PageRequest.of(request.page(), request.size()));
        // Read apart from the sections, whose passages are long.
        var ids = found.map(ExamTest::getId).getContent();
        var skills = tests.skillsOf(ids);
        var covers = media.coversOf(ids);
        return found.map(test ->
                mapper.toSummary(test, skills.get(test.getId()), sign(covers.get(test.getId()))));
    }

    @Override
    @Transactional(readOnly = true)
    public TestOverviewResponse overview(UUID testId) {
        var test = visible(testId);
        var skills = test.getSections().stream().map(TestSection::getSkill);
        var cover = media.coversOf(List.of(testId)).get(testId);
        return mapper.toOverview(test, skills.distinct().sorted().toList(), sign(cover));
    }

    @Override
    @Transactional(readOnly = true)
    public List<TestSampleResponse> samples(ExamCode examCode, String partCode, String title) {
        return tests
                .findWithPart(examCode, partCode, title, PageRequest.of(0, MAX_SAMPLES))
                .stream()
                .map(mapper::toSample)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<UUID> pickSamples(ExamCode examCode, String partCode, int count) {
        var ids =
                tests.findWithPart(examCode, partCode, "", Pageable.unpaged()).stream()
                        .filter(test -> !test.isAiGenerated())
                        .map(ExamTest::getId)
                        .collect(Collectors.toCollection(ArrayList::new));
        Collections.shuffle(ids);
        return List.copyOf(ids.subList(0, Math.min(count, ids.size())));
    }

    @Override
    @Transactional(readOnly = true)
    public List<TestContent.Section> sections(
            ExamCode examCode, String partCode, List<UUID> testIds) {
        return testIds.stream()
                .map(this::visible)
                .map(test ->
                        mapper.toContent(test).sections().stream()
                                .filter(section -> section.partCode().equals(partCode))
                                .filter(section -> test.getExamCode() == examCode)
                                .findFirst()
                                .orElseThrow(TestCatalogServiceImpl::notFound))
                .toList();
    }

    private String sign(String objectKey) {
        return objectKey == null ? null : storage.presignRead(objectKey, READ_TTL);
    }

    private ExamTest visible(UUID testId) {
        return tests.findById(testId)
                .filter(ExamTest::isVisible)
                .orElseThrow(TestCatalogServiceImpl::notFound);
    }

    private static ApiException notFound() {
        return new ApiException(CommonError.NOT_FOUND, null);
    }
}
