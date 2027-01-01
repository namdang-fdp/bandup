package com.bandup.modules.content.catalog.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.modules.content.api.ContentApi;
import com.bandup.modules.content.api.dto.ClipMedia;
import com.bandup.modules.content.api.dto.ExamPaper;
import com.bandup.modules.content.api.dto.FlagReceipt;
import com.bandup.modules.content.api.dto.ListeningClip;
import com.bandup.modules.content.api.dto.ListeningSource;
import com.bandup.modules.content.api.dto.TestKey;
import com.bandup.modules.content.api.dto.TestName;
import com.bandup.modules.content.api.dto.TestOutline;
import com.bandup.modules.content.api.dto.TestPaper;
import com.bandup.modules.content.api.dto.WritingTask;
import com.bandup.modules.content.catalog.entity.ExamTest;
import com.bandup.modules.content.catalog.entity.MediaAsset;
import com.bandup.modules.content.catalog.entity.Question;
import com.bandup.modules.content.catalog.entity.QuestionGroup;
import com.bandup.modules.content.catalog.entity.TestSection;
import com.bandup.modules.content.catalog.entity.TestVersion;
import com.bandup.modules.content.catalog.enumType.MediaKind;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestStatus;
import com.bandup.modules.content.catalog.mapper.TestMapper;
import com.bandup.modules.content.catalog.repository.ExamTestRepository;
import com.bandup.modules.content.catalog.repository.MediaAssetRepository;
import com.bandup.modules.content.catalog.service.ExamSealService;
import com.bandup.modules.content.lesson.service.LessonClipService;
import com.bandup.modules.content.review.enumType.FlagReason;
import com.bandup.modules.content.review.service.QuestionFlagService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ContentApiServiceImpl implements ContentApi {
    private static final Duration READ_TTL = Duration.ofHours(1);
    private static final Duration AI_READ_TTL = Duration.ofMinutes(10);

    /** A clip before its files are signed. */
    private record Recording(
            UUID id, TestSection section, String transcript, List<String> objectKeys) {}

    ExamTestRepository tests;
    MediaAssetRepository media;
    LessonClipService lessons;
    QuestionFlagService flags;
    ExamSealService seals;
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
    public ExamPaper examPaper(UUID testId, Set<UUID> sectionIds) {
        return ExamPaper.of(paper(testId, sectionIds));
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

    private WritingTask writingTask(TestSection section, QuestionGroup group, Question question) {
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
        var images =
                Stream.of(section.getMedia(), group.getMedia(), question.getMedia())
                        .flatMap(List::stream)
                        .filter(asset -> asset.getKind() == MediaKind.IMAGE)
                        .map(asset ->
                                storage.presignInternalRead(asset.getObjectKey(), AI_READ_TTL))
                        .toList();
        return new WritingTask(group.getQuestionType().name(), prompt, images);
    }

    @Override
    @Transactional
    public FlagReceipt flag(
            UUID testId, UUID questionId, UUID reporterId, String reason, String note) {
        var questions =
                visible(testId).getSections().stream()
                        .flatMap(section -> section.getGroups().stream())
                        .flatMap(group -> group.getQuestions().stream())
                        .map(Question::getId);
        if (questionId != null && questions.noneMatch(questionId::equals))
            throw new ApiException(CommonError.NOT_FOUND, null);
        return flags.report(reporterId, testId, questionId, FlagReason.valueOf(reason), note);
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
    public boolean exists(UUID testId) {
        return tests.existsById(testId);
    }

    @Override
    @Transactional(readOnly = true)
    public List<UUID> versions(UUID testId) {
        UUID first = visible(testId).getId();
        for (var before = Optional.of(first); before.isPresent(); ) {
            first = before.get();
            before = tests.findDerivedFrom(first);
        }
        List<UUID> versions = new ArrayList<>(List.of(first));
        for (int i = 0; i < versions.size(); i++)
            versions.addAll(tests.findVisibleVersions(versions.get(i)));
        return versions;
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, UUID> publishedVersions(Collection<UUID> testIds) {
        // shortcut: reads every version there is. Query the families asked for past a few thousand.
        var all = tests.findVersions();
        var byId = all.stream().collect(Collectors.toMap(TestVersion::id, Function.identity()));
        // Oldest first, so of two branches the one published last wins.
        Map<UUID, UUID> published = new HashMap<>();
        for (var version : all)
            if (version.status() == TestStatus.PUBLISHED)
                published.put(origin(version.id(), byId), version.id());
        Map<UUID, UUID> found = new HashMap<>();
        for (var id : testIds) {
            var now = byId.containsKey(id) ? published.get(origin(id, byId)) : null;
            if (now != null) found.put(id, now);
        }
        return found;
    }

    @Override
    @Transactional(readOnly = true)
    public List<TestName> testNames() {
        var all = tests.findVersions();
        var byId = all.stream().collect(Collectors.toMap(TestVersion::id, Function.identity()));
        return all.stream()
                .map(test -> new TestName(test.id(), origin(test.id(), byId), test.title()))
                .toList();
    }

    private static UUID origin(UUID id, Map<UUID, TestVersion> versions) {
        var origin = id;
        for (var version = versions.get(id);
                version != null && version.derivedFromTestId() != null;
                version = versions.get(origin)) origin = version.derivedFromTestId();
        return origin;
    }

    @Override
    @Transactional(readOnly = true)
    public List<ListeningSource> listeningSources() {
        return Stream.concat(
                        tests.findListeningSources().stream(), lessons.publishedSources().stream())
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<ListeningClip> listeningClips(UUID sourceId) {
        var test = open(sourceId);
        if (test.isEmpty()) return lessons.publishedClip(sourceId).stream().toList();
        return test.stream()
                .flatMap(ContentApiServiceImpl::recordings)
                .map(clip -> listeningClip(test.get(), clip))
                .toList();
    }

    private static ListeningClip listeningClip(ExamTest test, Recording clip) {
        return new ListeningClip(
                clip.id(),
                test.getExamCode().name(),
                clip.section().getTitle(),
                test.getTitle(),
                clip.section().getPartCode(),
                clip.section().getTopic() == null ? null : clip.section().getTopic().name(),
                null,
                null,
                null,
                MediaKind.AUDIO.name(),
                false,
                test.getPublishedAt(),
                clip.transcript());
    }

    @Override
    @Transactional(readOnly = true)
    public ClipMedia clipMedia(UUID sourceId, UUID clipId) {
        return recording(sourceId, clipId)
                .map(clip ->
                        new ClipMedia(
                                clip.objectKeys().stream().map(this::sign).toList(),
                                clip.section()
                                        .cover()
                                        .map(cover -> sign(cover.getObjectKey()))
                                        .orElse(null)))
                .or(() -> lessons.publishedMedia(clipId))
                .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<String> clipMediaForAi(UUID sourceId, UUID clipId) {
        return recording(sourceId, clipId)
                .map(Recording::objectKeys)
                .map(keys -> keys.size() == 1 ? keys.getFirst() : null)
                .or(() -> lessons.publishedMediaKey(clipId))
                .map(key -> storage.presignInternalRead(key, AI_READ_TTL));
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, String> clipPosters(Collection<UUID> clipIds) {
        Map<UUID, String> posters = new HashMap<>(lessons.posters(clipIds));
        media.clipCoversOf(clipIds).forEach((clip, key) -> posters.put(clip, sign(key)));
        return posters;
    }

    @Override
    public void checkExamSeal(UUID userId, UUID testId) {
        seals.check(userId, testId);
    }

    @Override
    public boolean underExam(UUID userId, UUID testId) {
        return seals.sealed(userId, testId);
    }

    @Override
    public void checkSpeakingSeal(UUID userId, UUID testId) {
        seals.checkUntilSpoken(userId, testId);
    }

    private Optional<ExamTest> open(UUID testId) {
        return tests.findById(testId).filter(test -> test.getStatus() == TestStatus.PUBLISHED);
    }

    private Optional<Recording> recording(UUID testId, UUID clipId) {
        return open(testId).stream()
                .flatMap(ContentApiServiceImpl::recordings)
                .filter(clip -> clip.id().equals(clipId))
                .findFirst();
    }

    /** Listening audio that has a transcript, in the order of the paper. */
    private static Stream<Recording> recordings(ExamTest test) {
        return test.getSections().stream()
                .filter(section -> section.getSkill() == Skill.LISTENING)
                .flatMap(ContentApiServiceImpl::recordings)
                .filter(clip -> !clip.objectKeys().isEmpty() && !clip.transcript().isBlank());
    }

    private static Stream<Recording> recordings(TestSection section) {
        var audio = audio(section.getMedia());
        if (audio.isEmpty())
            return section.getGroups().stream()
                    .map(group ->
                            new Recording(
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
        return Stream.of(new Recording(section.getId(), section, transcript, audio));
    }

    private static String transcript(TestSection section) {
        var content = section.getContent();
        return content == null ? "" : Objects.toString(content.transcript(), "");
    }

    private static String transcript(QuestionGroup group) {
        var content = group.getContent();
        return content == null ? "" : Objects.toString(content.transcript(), "");
    }

    private static List<String> audio(List<MediaAsset> media) {
        return media.stream()
                .filter(asset -> asset.getKind() == MediaKind.AUDIO)
                .map(MediaAsset::getObjectKey)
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
