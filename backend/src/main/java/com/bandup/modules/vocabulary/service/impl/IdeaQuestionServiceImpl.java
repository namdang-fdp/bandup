package com.bandup.modules.vocabulary.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.modules.intake.api.IntakeHandler;
import com.bandup.modules.intake.api.dto.IntakeActor;
import com.bandup.modules.intake.api.dto.IntakeCheck;
import com.bandup.modules.intake.api.dto.IntakeContent;
import com.bandup.modules.intake.api.dto.IntakeFinding;
import com.bandup.modules.intake.api.dto.IntakeUpload;
import com.bandup.modules.vocabulary.dto.request.AddIdeaQuestionsRequest;
import com.bandup.modules.vocabulary.dto.response.IdeaOverviewResponse;
import com.bandup.modules.vocabulary.dto.response.ManagedIdeaQuestionResponse;
import com.bandup.modules.vocabulary.entity.IdeaQuestion;
import com.bandup.modules.vocabulary.enumType.IdeaKind;
import com.bandup.modules.vocabulary.enumType.IdeaQuestionStatus;
import com.bandup.modules.vocabulary.enumType.IdeaTopic;
import com.bandup.modules.vocabulary.exception.VocabularyError;
import com.bandup.modules.vocabulary.mapper.IdeaMapper;
import com.bandup.modules.vocabulary.repository.IdeaQuestionRepository;
import com.bandup.modules.vocabulary.service.IdeaQuestionService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * The questions, and the gate for those that come in packages. A question is never edited, so what
 * waits is the question itself, and nobody sends the same one twice.
 */
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class IdeaQuestionServiceImpl
        implements IdeaQuestionService, IntakeHandler<AddIdeaQuestionsRequest.Question> {
    IdeaQuestionRepository questions;
    IdeaMapper mapper;

    @Override
    @Transactional
    public List<IdeaOverviewResponse.Question> add(AddIdeaQuestionsRequest request) {
        int position = lastPosition();
        var known = new HashSet<>(published().keySet());
        var added = new ArrayList<IdeaQuestion>();
        for (var question : request.questions())
            if (known.add(key(question.promptEn())))
                added.add(
                        new IdeaQuestion(++position, question, IdeaQuestionStatus.PUBLISHED, null));
        return questions.saveAll(added).stream()
                .map(question -> mapper.toQuestion(question, null))
                .toList();
    }

    /** One at a time from here on: the next place depends on the others. */
    private int lastPosition() {
        questions.findFirstByOrderByPosition();
        return questions.findFirstByOrderByPositionDesc().map(IdeaQuestion::getPosition).orElse(0);
    }

    private Map<String, UUID> published() {
        return questions.findByStatusOrderByPosition(IdeaQuestionStatus.PUBLISHED).stream()
                .collect(
                        Collectors.toMap(
                                question -> key(question.getPromptEn()),
                                IdeaQuestion::getId,
                                (first, second) -> first));
    }

    private static String key(String prompt) {
        return prompt.toLowerCase(Locale.ROOT);
    }

    @Override
    @Transactional
    public void delete(UUID questionId) {
        if (!questions.existsById(questionId)) throw notFound();
        try {
            questions.deleteById(questionId);
            questions.flush();
        } catch (DataIntegrityViolationException e) {
            // An answer points at it, see fk_idea_exercise_question_id.
            throw new ApiException(VocabularyError.IDEA_QUESTION_ANSWERED, null);
        }
    }

    @Override
    @Transactional(readOnly = true)
    public ManagedIdeaQuestionResponse get(UUID questionId) {
        return mapper.toManaged(
                questions.findById(questionId).orElseThrow(IdeaQuestionServiceImpl::notFound));
    }

    @Override
    @Transactional
    public void publish(UUID questionId) {
        locked(questionId).setStatus(IdeaQuestionStatus.PUBLISHED);
    }

    @Override
    @Transactional
    public void archive(UUID questionId) {
        archive(locked(questionId));
    }

    private static void archive(IdeaQuestion question) {
        if (question.getStatus() != IdeaQuestionStatus.PUBLISHED)
            throw new ApiException(VocabularyError.IDEA_QUESTION_DECIDED, null);
        question.setStatus(IdeaQuestionStatus.ARCHIVED);
    }

    private IdeaQuestion locked(UUID questionId) {
        return questions.findLockedById(questionId).orElseThrow(IdeaQuestionServiceImpl::notFound);
    }

    @Override
    public String type() {
        return "IDEA_QUESTION";
    }

    @Override
    public Class<AddIdeaQuestionsRequest.Question> dataType() {
        return AddIdeaQuestionsRequest.Question.class;
    }

    @Override
    public AddIdeaQuestionsRequest.Question example() {
        return new AddIdeaQuestionsRequest.Question(
                IdeaTopic.TRAVEL,
                IdeaKind.SPEAKING_1,
                "How do you choose where to go on holiday?",
                "Bạn chọn nơi đi nghỉ như thế nào?");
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
    public String reviewPermission() {
        return "idea:manage";
    }

    @Override
    public String publishPermission() {
        return "idea:manage";
    }

    @Override
    @Transactional(readOnly = true)
    public List<List<IntakeFinding>> check(
            IntakeCheck check, List<AddIdeaQuestionsRequest.Question> items) {
        // Nobody but reviewers sees a question before it is published, not even its sender.
        if (!check.submit())
            return items.stream()
                    .map(item -> List.of(finding(true, "SUBMIT_REQUIRED", null)))
                    .toList();
        var known = published();
        var before = new HashMap<String, Integer>();
        return items.stream()
                .map(item -> {
                    var key = key(item.promptEn());
                    if (known.containsKey(key))
                        return List.of(finding(false, "DUPLICATE", known.get(key)));
                    return before.merge(key, 1, Integer::sum) > 1
                            ? List.of(finding(false, "DUPLICATE_IN_PACKAGE", null))
                            : List.<IntakeFinding>of();
                })
                .toList();
    }

    private static IntakeFinding finding(boolean blocking, String code, UUID contentId) {
        return new IntakeFinding(blocking, code, null, null, null, null, contentId);
    }

    @Override
    @Transactional
    public void create(
            UUID senderId, boolean limited, UUID itemId, AddIdeaQuestionsRequest.Question data) {
        int position = lastPosition();
        if (questions.existsByIntakeItemId(itemId)) return;
        questions.save(new IdeaQuestion(position + 1, data, IdeaQuestionStatus.DRAFT, itemId));
    }

    @Override
    @Transactional
    public void submit(UUID senderId, boolean limited, UUID itemId) {
        var question = current(itemId);
        if (question.getStatus() == IdeaQuestionStatus.DRAFT)
            question.setStatus(IdeaQuestionStatus.IN_REVIEW);
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, IntakeContent> contents(Collection<UUID> itemIds) {
        return questions.findByIntakeItemIdIn(itemIds).stream()
                .collect(
                        Collectors.toMap(
                                IdeaQuestion::getIntakeItemId,
                                question ->
                                        new IntakeContent(
                                                question.getId(),
                                                question.getPromptEn(),
                                                question.getStatus().name(),
                                                question.getStatus() == IdeaQuestionStatus.IN_REVIEW
                                                        ? question.getId()
                                                        : null,
                                                0)));
    }

    @Override
    @Transactional(readOnly = true)
    public List<IntakeFinding> recheck(UUID itemId) {
        var question =
                questions.findByIntakeItemIdIn(List.of(itemId)).stream()
                        .findFirst()
                        .orElseThrow(IdeaQuestionServiceImpl::notFound);
        var same = published().get(key(question.getPromptEn()));
        return same == null ? List.of() : List.of(finding(false, "DUPLICATE", same));
    }

    @Override
    @Transactional
    public void publish(IntakeActor actor, UUID packageId, UUID itemId, UUID revision) {
        waiting(itemId).setStatus(IdeaQuestionStatus.PUBLISHED);
    }

    @Override
    @Transactional
    public void giveBack(
            IntakeActor actor, UUID packageId, UUID itemId, UUID revision, String note) {
        waiting(itemId).setStatus(IdeaQuestionStatus.DRAFT);
    }

    @Override
    @Transactional
    public void retract(IntakeActor actor, UUID packageId, UUID itemId, String note) {
        archive(current(itemId));
    }

    @Override
    public IntakeUpload upload(UUID senderId, boolean bulk, String kind, String contentType) {
        throw new ApiException(CommonError.INVALID_REQUEST, null);
    }

    private IdeaQuestion waiting(UUID itemId) {
        var question = current(itemId);
        if (question.getStatus() != IdeaQuestionStatus.IN_REVIEW)
            throw new ApiException(VocabularyError.IDEA_QUESTION_DECIDED, null);
        return question;
    }

    private IdeaQuestion current(UUID itemId) {
        return questions
                .findLockedByIntakeItemId(itemId)
                .orElseThrow(IdeaQuestionServiceImpl::notFound);
    }

    private static ApiException notFound() {
        return new ApiException(CommonError.NOT_FOUND, null);
    }
}
