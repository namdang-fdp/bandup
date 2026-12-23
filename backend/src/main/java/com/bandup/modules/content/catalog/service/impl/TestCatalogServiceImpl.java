package com.bandup.modules.content.catalog.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.modules.content.catalog.dto.request.ListTestsRequest;
import com.bandup.modules.content.catalog.dto.response.TestOverviewResponse;
import com.bandup.modules.content.catalog.dto.response.TestPaperResponse;
import com.bandup.modules.content.catalog.dto.response.TestSummaryResponse;
import com.bandup.modules.content.catalog.entity.ExamTest;
import com.bandup.modules.content.catalog.entity.TestSection;
import com.bandup.modules.content.catalog.entity.TestSkill;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestStatus;
import com.bandup.modules.content.catalog.mapper.TestMapper;
import com.bandup.modules.content.catalog.repository.ExamTestRepository;
import com.bandup.modules.content.catalog.service.TestCatalogService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TestCatalogServiceImpl implements TestCatalogService {
    private static final Duration READ_TTL = Duration.ofHours(1);

    ExamTestRepository tests;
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
                        request.title(),
                        PageRequest.of(request.page(), request.size()));
        // Read apart from the sections, whose passages are long.
        Map<UUID, List<Skill>> skills =
                tests.findSkills(found.map(ExamTest::getId).getContent()).stream()
                        .collect(
                                Collectors.groupingBy(
                                        TestSkill::testId,
                                        Collectors.mapping(TestSkill::skill, Collectors.toList())));
        return found.map(test -> mapper.toSummary(test, inOrder(skills.get(test.getId()))));
    }

    @Override
    @Transactional(readOnly = true)
    public TestOverviewResponse overview(UUID testId) {
        var test = visible(testId);
        return mapper.toOverview(
                test, inOrder(test.getSections().stream().map(TestSection::getSkill).toList()));
    }

    @Override
    @Transactional(readOnly = true)
    public TestPaperResponse paper(UUID testId) {
        return mapper.toPaper(visible(testId), key -> storage.presignRead(key, READ_TTL));
    }

    private ExamTest visible(UUID testId) {
        return tests.findById(testId)
                .filter(test ->
                        test.getStatus() == TestStatus.PUBLISHED
                                || test.getStatus() == TestStatus.ARCHIVED)
                .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
    }

    private static List<Skill> inOrder(List<Skill> skills) {
        return skills.stream().distinct().sorted().toList();
    }
}
