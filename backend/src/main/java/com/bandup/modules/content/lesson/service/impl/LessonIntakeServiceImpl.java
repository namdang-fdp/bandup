package com.bandup.modules.content.lesson.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.modules.content.lesson.dto.request.CreateLessonRequest;
import com.bandup.modules.content.lesson.dto.request.CreateLessonUploadRequest;
import com.bandup.modules.content.lesson.entity.Lesson;
import com.bandup.modules.content.lesson.enumType.LessonFileKind;
import com.bandup.modules.content.lesson.enumType.LessonLevel;
import com.bandup.modules.content.lesson.enumType.LessonMediaKind;
import com.bandup.modules.content.lesson.enumType.LessonStatus;
import com.bandup.modules.content.lesson.enumType.LessonTopic;
import com.bandup.modules.content.lesson.exception.LessonError;
import com.bandup.modules.content.lesson.repository.LessonRepository;
import com.bandup.modules.content.lesson.service.LessonService;
import com.bandup.modules.intake.api.IntakeHandler;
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
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Lessons at the gate: the ones editors make on the web, reached with the id of an item. */
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class LessonIntakeServiceImpl implements IntakeHandler<CreateLessonRequest> {
    LessonService service;
    LessonRepository lessons;

    @Override
    public String type() {
        return "LESSON";
    }

    @Override
    public Class<CreateLessonRequest> dataType() {
        return CreateLessonRequest.class;
    }

    @Override
    public CreateLessonRequest example() {
        return new CreateLessonRequest(
                "A clean slate",
                LessonTopic.IDIOM,
                LessonLevel.B1,
                "VOA Learning English",
                "https://learningenglish.voanews.com/a/1.html",
                true,
                "To start with a clean slate means to begin again.",
                LessonMediaKind.VIDEO,
                "the key of a finished VIDEO upload",
                null);
    }

    @Override
    public String sendPermission() {
        return "content:write";
    }

    @Override
    public boolean bulkOnly() {
        return true;
    }

    @Override
    public String publishPermission() {
        return "content:publish";
    }

    /** One page is one lesson, so a page that is there already points at a copy. */
    @Override
    public List<List<IntakeFinding>> check(IntakeCheck check, List<CreateLessonRequest> items) {
        var known = published(items.stream().map(CreateLessonRequest::sourceUrl).toList());
        var before = new HashSet<String>();
        return items.stream()
                .map(item -> {
                    var findings = new ArrayList<IntakeFinding>();
                    // An editor may add the words later, unless it is meant for learners now.
                    if (item.transcript().isBlank())
                        findings.add(
                                finding(
                                        check.submit(),
                                        LessonError.LESSON_INCOMPLETE.name(),
                                        null,
                                        null));
                    var copy = known.get(item.sourceUrl());
                    if (copy != null)
                        findings.add(finding(false, "DUPLICATE", copy.getTitle(), copy.getId()));
                    if (!before.add(item.sourceUrl()))
                        findings.add(
                                finding(false, "DUPLICATE_IN_PACKAGE", item.sourceUrl(), null));
                    return (List<IntakeFinding>) findings;
                })
                .toList();
    }

    private Map<String, Lesson> published(Collection<String> sourceUrls) {
        return lessons.findByStatusAndSourceUrlIn(LessonStatus.PUBLISHED, sourceUrls).stream()
                .collect(
                        Collectors.toMap(
                                Lesson::getSourceUrl, Function.identity(), (one, other) -> one));
    }

    private static IntakeFinding finding(
            boolean blocking, String code, String text, UUID contentId) {
        return new IntakeFinding(blocking, code, null, null, null, text, contentId);
    }

    @Override
    public void create(UUID senderId, boolean limited, UUID itemId, CreateLessonRequest data) {
        try {
            service.createFromIntake(senderId, itemId, data);
        } catch (ApiException e) {
            // Only storage answers these here, and "not found" alone would tell the sender nothing.
            if (e.code() == CommonError.NOT_FOUND || e.code() == CommonError.FORBIDDEN)
                throw new ApiException(LessonError.UPLOAD_MISSING, null);
            throw e;
        }
    }

    @Override
    public void submit(UUID senderId, boolean limited, UUID itemId) {
        service.submit(current(itemId).getId());
    }

    @Override
    public Map<UUID, IntakeContent> contents(Collection<UUID> itemIds) {
        return lessons.findByIntakeItemIdIn(itemIds).stream()
                .collect(
                        Collectors.toMap(
                                Lesson::getIntakeItemId,
                                lesson ->
                                        new IntakeContent(
                                                lesson.getId(),
                                                lesson.getTitle(),
                                                lesson.getReviewRevision() == null
                                                        ? lesson.getStatus().name()
                                                        : "IN_REVIEW",
                                                lesson.getReviewRevision(),
                                                lesson.getEditVersion())));
    }

    @Override
    public List<IntakeFinding> recheck(UUID itemId) {
        return published(List.of(current(itemId).getSourceUrl())).values().stream()
                .map(copy -> finding(false, "DUPLICATE", copy.getTitle(), copy.getId()))
                .toList();
    }

    @Override
    public void publish(IntakeActor actor, UUID packageId, UUID itemId, UUID revision) {
        service.publishReviewed(current(itemId).getId(), revision);
    }

    @Override
    public void giveBack(
            IntakeActor actor, UUID packageId, UUID itemId, UUID revision, String note) {
        service.giveBack(current(itemId).getId(), revision);
    }

    @Override
    public void retract(IntakeActor actor, UUID packageId, UUID itemId, String note) {
        service.archive(current(itemId).getId());
    }

    private Lesson current(UUID itemId) {
        return lessons.findByIntakeItemIdIn(List.of(itemId)).stream()
                .findFirst()
                .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
    }

    @Override
    public IntakeUpload upload(UUID senderId, boolean bulk, String kind, String contentType) {
        var file =
                Arrays.stream(LessonFileKind.values())
                        .filter(known -> known.name().equals(kind))
                        .findFirst()
                        .orElseThrow(() -> new ApiException(CommonError.INVALID_REQUEST, null));
        var form =
                service.createUpload(
                        senderId, bulk, new CreateLessonUploadRequest(file, contentType));
        return new IntakeUpload(form.key(), form.url(), form.fields(), form.expiresAt());
    }
}
