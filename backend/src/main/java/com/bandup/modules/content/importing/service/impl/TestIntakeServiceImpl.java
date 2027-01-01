package com.bandup.modules.content.importing.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.modules.content.catalog.dto.request.CreateUploadRequest;
import com.bandup.modules.content.catalog.dto.request.SaveTestRequest;
import com.bandup.modules.content.catalog.dto.response.DuplicateResponse;
import com.bandup.modules.content.catalog.entity.ExamTest;
import com.bandup.modules.content.catalog.enumType.ExamCode;
import com.bandup.modules.content.catalog.enumType.MediaKind;
import com.bandup.modules.content.catalog.enumType.QuestionType;
import com.bandup.modules.content.catalog.enumType.SourceType;
import com.bandup.modules.content.catalog.enumType.TestDifficulty;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.content.catalog.enumType.TestStatus;
import com.bandup.modules.content.catalog.enumType.TestTopic;
import com.bandup.modules.content.catalog.service.DuplicateService;
import com.bandup.modules.content.catalog.service.TestDraftService;
import com.bandup.modules.content.importing.exception.ImportError;
import com.bandup.modules.content.review.service.TestReviewService;
import com.bandup.modules.intake.api.IntakeEditor;
import com.bandup.modules.intake.api.dto.IntakeActor;
import com.bandup.modules.intake.api.dto.IntakeCheck;
import com.bandup.modules.intake.api.dto.IntakeContent;
import com.bandup.modules.intake.api.dto.IntakeFinding;
import com.bandup.modules.intake.api.dto.IntakeUpload;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

/** Tests at the gate: the drafts and the review of the web, reached with the id of an item. */
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TestIntakeServiceImpl implements IntakeEditor<SaveTestRequest> {
    /** "path CODE". The path leads to a section, group or question, or else names a part. */
    private static final Pattern PROBLEM =
            Pattern.compile(
                    "(?:sections\\[(?<section>\\d+)](?:\\.groups\\[(?<group>\\d+)]"
                            + "(?:\\.questions\\[(?<question>\\d+)])?)?|(?<part>\\S*)) (?<code>\\S+)");

    TestDraftService drafts;
    TestReviewService reviews;
    DuplicateService duplicates;

    @Override
    public String type() {
        return "TEST";
    }

    @Override
    public Class<SaveTestRequest> dataType() {
        return SaveTestRequest.class;
    }

    @Override
    public SaveTestRequest example() {
        var question =
                new SaveTestRequest.Question(
                        1,
                        new SaveTestRequest.Prompt(
                                "When does the library open on Saturday?",
                                List.of(
                                        new SaveTestRequest.Option("A", "At eight"),
                                        new SaveTestRequest.Option("B", "At nine"),
                                        new SaveTestRequest.Option("C", "At ten"),
                                        new SaveTestRequest.Option("D", "It stays closed"))),
                        List.of("B"),
                        new SaveTestRequest.Explanation(
                                "Bài đọc nói thư viện mở cửa lúc chín giờ vào thứ Bảy.",
                                "The passage says it opens at nine on Saturdays."),
                        List.of());
        var group =
                new SaveTestRequest.Group(
                        QuestionType.MCQ_SINGLE,
                        "Choose the correct answer A, B, C or D.",
                        null,
                        List.of(),
                        List.of(question));
        var section =
                new SaveTestRequest.Section(
                        "READING_PASSAGE_1",
                        "The library",
                        null,
                        null,
                        new SaveTestRequest.SectionContent(
                                "The library opens at eight on weekdays and at nine on Saturdays.",
                                null),
                        List.of(),
                        List.of(group),
                        null);
        return new SaveTestRequest(
                ExamCode.VSTEP,
                TestKind.PART,
                "Reading passage 1: The library",
                null,
                600,
                SourceType.COMMUNITY,
                "Written for this example",
                TestTopic.SOCIETY,
                TestDifficulty.EASY,
                List.of(section),
                null,
                null);
    }

    @Override
    public String sendPermission() {
        return "content:write";
    }

    @Override
    public String publishPermission() {
        return "content:publish";
    }

    @Override
    public List<List<IntakeFinding>> check(IntakeCheck check, List<SaveTestRequest> items) {
        var findings = items.stream().map(test -> check(check, test)).toList();
        // A refused test will not exist, so nothing is a copy of it.
        var kept =
                IntStream.range(0, items.size())
                        .filter(i -> findings.get(i).stream().noneMatch(IntakeFinding::blocking))
                        .boxed()
                        .toList();
        var copies = duplicates.find(kept.stream().map(items::get).toList(), check.itemIds());
        for (int i = 0; i < kept.size(); i++) {
            var found = findings.get(kept.get(i));
            copies.get(i).stream().map(TestIntakeServiceImpl::finding).forEach(found::add);
            // A published copy says enough.
            if (check.ownerId() != null
                    && copies.get(i).stream().allMatch(copy -> copy.testId() == null))
                duplicates
                        .findOwn(items.get(kept.get(i)), check.ownerId(), check.itemIds())
                        .map(copy -> finding("DUPLICATE_OWN", copy))
                        .ifPresent(found::add);
        }
        return findings;
    }

    private static IntakeFinding finding(DuplicateResponse copy) {
        return finding(copy.testId() == null ? "DUPLICATE_IN_PACKAGE" : "DUPLICATE", copy);
    }

    private static IntakeFinding finding(String code, DuplicateResponse copy) {
        return new IntakeFinding(
                false,
                code,
                null,
                null,
                null,
                copy.same() + "/" + copy.total() + " · " + copy.title(),
                copy.testId());
    }

    /** A draft may be incomplete, as on the web. */
    private List<IntakeFinding> check(IntakeCheck check, SaveTestRequest test) {
        try {
            return drafts.check(test, check.itemIds()).stream()
                    .map(problem -> finding(check.submit(), test, problem))
                    .collect(Collectors.toCollection(ArrayList::new));
        } catch (ApiException e) {
            return List.of(
                    new IntakeFinding(
                            true,
                            e.code().name(),
                            null,
                            null,
                            null,
                            "Files need an uploadKey and no id, a part has one cover at most, and"
                                    + " only BandUp itself writes the sourceType AI_GENERATED. For a"
                                    + " test you wrote, use COMMUNITY and name yourself in"
                                    + " sourceRef",
                            null));
        }
    }

    /** People look for a question by the number printed in the test, not by its place. */
    private static IntakeFinding finding(boolean blocking, SaveTestRequest test, String problem) {
        var found = PROBLEM.matcher(problem);
        if (!found.matches()) throw new IllegalStateException(problem);
        String code = found.group("code");
        if (found.group("section") == null) {
            String part = found.group("part").isEmpty() ? null : found.group("part");
            return new IntakeFinding(blocking, code, part, null, null, null, null);
        }
        var section = test.sections().get(Integer.parseInt(found.group("section")));
        Integer group = found.group("group") == null ? null : Integer.valueOf(found.group("group"));
        Integer question = null;
        if (found.group("question") != null) {
            int index = Integer.parseInt(found.group("question"));
            question = section.groups().get(group).questions().get(index).number();
        }
        return new IntakeFinding(blocking, code, section.partCode(), group, question, null, null);
    }

    @Override
    public void create(UUID senderId, boolean limited, UUID itemId, SaveTestRequest data) {
        storing(() -> drafts.createFromIntake(senderId, limited, itemId, data));
    }

    private static void storing(Runnable save) {
        try {
            save.run();
        } catch (ApiException e) {
            // Only storage answers these here, and "not found" alone would tell the sender nothing.
            if (e.code() == CommonError.NOT_FOUND || e.code() == CommonError.FORBIDDEN)
                throw new ApiException(ImportError.UPLOAD_MISSING, null);
            throw e;
        }
    }

    @Override
    public SaveTestRequest read(UUID senderId, UUID itemId) {
        return drafts.getRequest(senderId, latest(itemId).getId());
    }

    @Override
    public boolean replace(
            UUID senderId,
            boolean limited,
            UUID itemId,
            SaveTestRequest before,
            SaveTestRequest data) {
        return drafts.oneAtATime(
                senderId,
                () -> {
                    // First its version, then its content: a save in between is noticed.
                    var test = current(itemId);
                    var id = test.getId();
                    if (!drafts.getRequest(senderId, id).equals(before)) return false;
                    boolean waiting = test.getStatus() == TestStatus.IN_REVIEW;
                    if (waiting) reviews.withdraw(senderId, id);
                    try {
                        storing(() ->
                                drafts.replace(senderId, limited, id, test.getEditVersion(), data));
                    } finally {
                        // Also when it stays as it was: it does not lose its place in silence.
                        if (waiting) reviews.submit(senderId, id);
                    }
                    return true;
                });
    }

    @Override
    public boolean revisable() {
        return true;
    }

    @Override
    public boolean revise(
            UUID senderId,
            boolean limited,
            UUID itemId,
            SaveTestRequest before,
            SaveTestRequest data) {
        return drafts.oneAtATime(
                senderId,
                () -> {
                    if (!read(senderId, itemId).equals(before)) return false;
                    storing(() ->
                            drafts.revise(
                                    senderId,
                                    limited,
                                    current(itemId),
                                    data,
                                    id -> reviews.withdraw(senderId, id),
                                    id -> reviews.submit(senderId, id)));
                    return true;
                });
    }

    /** What is published cannot be deleted, so this is its new version or nothing. */
    @Override
    public void delete(UUID senderId, UUID itemId) {
        drafts.delete(senderId, latest(itemId).getId());
    }

    @Override
    public void submit(UUID senderId, boolean limited, UUID itemId) {
        drafts.oneAtATime(
                senderId,
                () -> {
                    var test = current(itemId);
                    if (test.getStatus() == TestStatus.DRAFT)
                        reviews.submit(senderId, test.getId());
                    return null;
                });
    }

    @Override
    public Map<UUID, IntakeContent> contents(Collection<UUID> itemIds) {
        var tests = drafts.findByIntakeItems(itemIds);
        var submissions =
                reviews.submissions(
                        tests.values().stream()
                                .filter(test -> test.getStatus() == TestStatus.IN_REVIEW)
                                .map(ExamTest::getId)
                                .toList());
        var newVersions =
                drafts.findNewVersions(
                        tests.values().stream()
                                .filter(test -> test.getStatus() == TestStatus.PUBLISHED)
                                .toList());
        return tests.entrySet().stream()
                .collect(
                        Collectors.toMap(
                                Map.Entry::getKey,
                                entry -> {
                                    var test = entry.getValue();
                                    return new IntakeContent(
                                            test.getId(),
                                            test.getTitle(),
                                            test.getStatus().name(),
                                            submissions.get(test.getId()),
                                            test.getEditVersion(),
                                            newVersion(newVersions.get(test.getId())));
                                }));
    }

    private static IntakeContent.NewVersion newVersion(ExamTest next) {
        return next == null
                ? null
                : new IntakeContent.NewVersion(
                        next.getId(), next.getStatus().name(), next.getEditVersion());
    }

    @Override
    public List<IntakeFinding> recheck(UUID itemId) {
        return duplicates.findPublished(current(itemId).getId()).stream()
                .map(TestIntakeServiceImpl::finding)
                .toList();
    }

    @Override
    public void publish(IntakeActor actor, UUID packageId, UUID itemId, UUID revision) {
        reviews.publish(
                actor.id(), actor.ownAllowed(), current(itemId).getId(), revision, packageId);
    }

    @Override
    public void giveBack(
            IntakeActor actor, UUID packageId, UUID itemId, UUID revision, String note) {
        reviews.requestChanges(actor.id(), current(itemId).getId(), revision, note, packageId);
    }

    @Override
    public void retract(IntakeActor actor, UUID packageId, UUID itemId, String note) {
        reviews.archive(actor.id(), current(itemId).getId(), note, packageId);
    }

    private ExamTest current(UUID itemId) {
        return Optional.ofNullable(drafts.findByIntakeItems(List.of(itemId)).get(itemId))
                .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
    }

    /** What its sender works on: the new version of a published test, if there is one. */
    private ExamTest latest(UUID itemId) {
        var test = current(itemId);
        return test.getStatus() == TestStatus.PUBLISHED
                ? drafts.findNewVersions(List.of(test)).getOrDefault(test.getId(), test)
                : test;
    }

    @Override
    public IntakeUpload upload(UUID senderId, boolean bulk, String kind, String contentType) {
        var media =
                Arrays.stream(MediaKind.values())
                        .filter(known -> known.name().equals(kind))
                        .findFirst()
                        .orElseThrow(() -> new ApiException(CommonError.INVALID_REQUEST, null));
        var form = drafts.createUpload(senderId, bulk, new CreateUploadRequest(media, contentType));
        return new IntakeUpload(form.key(), form.url(), form.fields(), form.expiresAt());
    }
}
