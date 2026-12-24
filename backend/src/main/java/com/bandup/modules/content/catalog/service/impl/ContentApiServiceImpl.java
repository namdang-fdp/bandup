package com.bandup.modules.content.catalog.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.modules.content.api.ContentApi;
import com.bandup.modules.content.api.dto.AudioClip;
import com.bandup.modules.content.api.dto.TestKey;
import com.bandup.modules.content.api.dto.TestOutline;
import com.bandup.modules.content.api.dto.TestPaper;
import com.bandup.modules.content.api.dto.WritingTask;
import com.bandup.modules.content.catalog.entity.ExamTest;
import com.bandup.modules.content.catalog.entity.MediaAsset;
import com.bandup.modules.content.catalog.entity.Question;
import com.bandup.modules.content.catalog.entity.QuestionGroup;
import com.bandup.modules.content.catalog.entity.TestSection;
import com.bandup.modules.content.catalog.enumType.MediaKind;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.mapper.TestMapper;
import com.bandup.modules.content.catalog.repository.ExamTestRepository;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ContentApiServiceImpl implements ContentApi {
    private static final Duration READ_TTL = Duration.ofHours(1);

    ExamTestRepository tests;
    ObjectStorage storage;
    TestMapper mapper;

    @Override
    @Transactional(readOnly = true)
    public TestOutline outline(UUID testId) {
        return mapper.toOutline(visible(testId));
    }

    @Override
    @Transactional(readOnly = true)
    public TestPaper paper(UUID testId, Set<UUID> sectionIds) {
        var test = visible(testId);
        var chosen =
                test.getSections().stream()
                        .filter(section -> sectionIds.contains(section.getId()))
                        .toList();
        return mapper.toPaper(test, chosen, this::sign);
    }

    @Override
    @Transactional(readOnly = true)
    public TestKey key(UUID testId) {
        return mapper.toKey(visible(testId));
    }

    @Override
    @Transactional(readOnly = true)
    public WritingTask writingTask(UUID testId, UUID questionId) {
        for (var section : visible(testId).getSections())
            for (var group : section.getGroups())
                for (var question : group.getQuestions())
                    if (question.getId().equals(questionId))
                        return writingTask(section, group, question);
        throw new ApiException(CommonError.NOT_FOUND, null);
    }

    private static WritingTask writingTask(
            TestSection section, QuestionGroup group, Question question) {
        var content = group.getContent();
        String prompt =
                Stream.of(
                                section.getInstructions(),
                                group.getInstructions(),
                                content == null ? null : content.text(),
                                question.getPrompt().text())
                        .filter(text -> text != null && !text.isBlank())
                        .distinct()
                        .collect(Collectors.joining("\n\n"));
        boolean image =
                Stream.of(section.getMedia(), group.getMedia(), question.getMedia())
                        .flatMap(List::stream)
                        .anyMatch(asset -> asset.getKind() == MediaKind.IMAGE);
        return new WritingTask(group.getQuestionType().name(), prompt, image);
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, String> titles(Collection<UUID> testIds) {
        return tests.findAllById(testIds).stream()
                .filter(ExamTest::isVisible)
                .collect(Collectors.toMap(ExamTest::getId, ExamTest::getTitle));
    }

    @Override
    @Transactional(readOnly = true)
    public List<AudioClip> clips(UUID testId) {
        return visible(testId).getSections().stream()
                .filter(section -> section.getSkill() == Skill.LISTENING)
                .flatMap(this::clips)
                .filter(clip -> !clip.audioUrls().isEmpty() && !clip.transcript().isBlank())
                .toList();
    }

    private Stream<AudioClip> clips(TestSection section) {
        var audio = audio(section.getMedia());
        if (audio.isEmpty())
            return section.getGroups().stream()
                    .map(group ->
                            clip(
                                    group.getId(),
                                    section,
                                    transcript(group),
                                    audio(group.getMedia())));
        String transcript = transcript(section);
        if (transcript.isBlank())
            transcript =
                    section.getGroups().stream()
                            .map(ContentApiServiceImpl::transcript)
                            .collect(Collectors.joining("\n"));
        return Stream.of(clip(section.getId(), section, transcript, audio));
    }

    private static String transcript(TestSection section) {
        var content = section.getContent();
        return content == null ? "" : Objects.toString(content.transcript(), "");
    }

    private static String transcript(QuestionGroup group) {
        var content = group.getContent();
        return content == null ? "" : Objects.toString(content.transcript(), "");
    }

    private static AudioClip clip(
            UUID id, TestSection section, String transcript, List<String> audio) {
        return new AudioClip(id, section.getPartCode(), section.getTitle(), transcript, audio);
    }

    private List<String> audio(List<MediaAsset> media) {
        return media.stream()
                .filter(asset -> asset.getKind() == MediaKind.AUDIO)
                .map(asset -> sign(asset.getObjectKey()))
                .toList();
    }

    private String sign(String objectKey) {
        return storage.presignRead(objectKey, READ_TTL);
    }

    private ExamTest visible(UUID testId) {
        return tests.findById(testId)
                .filter(ExamTest::isVisible)
                .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
    }
}
