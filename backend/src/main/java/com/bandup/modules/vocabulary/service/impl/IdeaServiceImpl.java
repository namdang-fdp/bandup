package com.bandup.modules.vocabulary.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.ai.AiServiceAdapter;
import com.bandup.infrastructure.job.JobIds;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.modules.identity.api.IdentityApi;
import com.bandup.modules.vocabulary.dto.request.AddIdeaQuestionsRequest;
import com.bandup.modules.vocabulary.dto.request.AddVocabItemsRequest;
import com.bandup.modules.vocabulary.dto.request.CreateDeckRequest;
import com.bandup.modules.vocabulary.dto.request.ListMissingTermsRequest;
import com.bandup.modules.vocabulary.dto.request.SubmitIdeaRequest;
import com.bandup.modules.vocabulary.dto.request.VocabItemRequest;
import com.bandup.modules.vocabulary.dto.response.IdeaOverviewResponse;
import com.bandup.modules.vocabulary.dto.response.IdeaResponse;
import com.bandup.modules.vocabulary.dto.response.MissingTermResponse;
import com.bandup.modules.vocabulary.entity.IdeaExercise;
import com.bandup.modules.vocabulary.entity.IdeaFeedback;
import com.bandup.modules.vocabulary.entity.IdeaLatest;
import com.bandup.modules.vocabulary.entity.IdeaQuestion;
import com.bandup.modules.vocabulary.entity.IdeaResult;
import com.bandup.modules.vocabulary.entity.IdeaWork;
import com.bandup.modules.vocabulary.entity.MissingTerm;
import com.bandup.modules.vocabulary.entity.VocabItem;
import com.bandup.modules.vocabulary.enumType.IdeaMark;
import com.bandup.modules.vocabulary.enumType.IdeaStatus;
import com.bandup.modules.vocabulary.enumType.VocabSource;
import com.bandup.modules.vocabulary.event.IdeaSubmittedEvent;
import com.bandup.modules.vocabulary.exception.VocabularyError;
import com.bandup.modules.vocabulary.job.IdeaFeedbackJob;
import com.bandup.modules.vocabulary.mapper.IdeaMapper;
import com.bandup.modules.vocabulary.policy.DailyLimitPolicy.Day;
import com.bandup.modules.vocabulary.policy.IdeaLimitPolicy;
import com.bandup.modules.vocabulary.policy.IdeaLimitPolicy.Left;
import com.bandup.modules.vocabulary.policy.ReusePolicy;
import com.bandup.modules.vocabulary.repository.IdeaExerciseRepository;
import com.bandup.modules.vocabulary.repository.IdeaQuestionRepository;
import com.bandup.modules.vocabulary.repository.MissingTermRepository;
import com.bandup.modules.vocabulary.repository.VocabItemRepository;
import com.bandup.modules.vocabulary.service.DeckService;
import com.bandup.modules.vocabulary.service.IdeaService;

import jakarta.validation.Validator;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.scheduling.JobScheduler;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class IdeaServiceImpl implements IdeaService {
    /** Failed answers do not count against the day, so they need a limit of their own. */
    private static final RateLimit LIMIT = new RateLimit("vocabulary-idea", 5, 20);

    /** Enough to notice a word that comes back within a few months. */
    private static final Limit EARLIER = Limit.of(200);

    IdeaQuestionRepository questions;
    IdeaExerciseRepository exercises;
    MissingTermRepository terms;
    VocabItemRepository items;
    DeckService decks;
    IdentityApi identity;
    AiServiceAdapter ai;
    RateLimiter limiter;
    JobScheduler jobs;
    Validator validator;
    IdeaMapper mapper;
    ApplicationEventPublisher events;

    @Override
    @Transactional(readOnly = true)
    public IdeaOverviewResponse overview(UUID actorId) {
        var latest =
                exercises.findLatest(actorId).stream()
                        .collect(Collectors.toMap(IdeaLatest::questionId, Function.identity()));
        return new IdeaOverviewResponse(
                ai.configured(),
                left(actorId).today(),
                questions.findAllByOrderByPosition().stream()
                        .map(question -> mapper.toQuestion(question, latest.get(question.getId())))
                        .toList());
    }

    // shortcut: the overview sends every question at once, page it once there are many hundreds.
    @Override
    @Transactional
    public List<IdeaOverviewResponse.Question> addQuestions(AddIdeaQuestionsRequest request) {
        // One at a time: both the place and what is there already depend on the others.
        questions.findFirstByOrderByPosition();
        var all = questions.findAllByOrderByPosition();
        var known =
                all.stream()
                        .map(question -> key(question.getPromptEn()))
                        .collect(Collectors.toSet());
        int position = all.isEmpty() ? 0 : all.getLast().getPosition();
        var added = new ArrayList<IdeaQuestion>();
        for (var question : request.questions())
            if (known.add(key(question.promptEn())))
                added.add(
                        new IdeaQuestion(
                                ++position,
                                question.topic(),
                                question.kind(),
                                question.promptEn(),
                                question.promptVi()));
        return questions.saveAll(added).stream()
                .map(question -> mapper.toQuestion(question, null))
                .toList();
    }

    private static String key(String prompt) {
        return prompt.toLowerCase(Locale.ROOT);
    }

    @Override
    @Transactional
    public void deleteQuestion(UUID questionId) {
        if (!questions.existsById(questionId)) throw new ApiException(CommonError.NOT_FOUND, null);
        try {
            questions.deleteById(questionId);
            questions.flush();
        } catch (DataIntegrityViolationException e) {
            // An answer points at it, see fk_idea_exercise_question_id.
            throw new ApiException(VocabularyError.IDEA_QUESTION_ANSWERED, null);
        }
    }

    @Override
    @Transactional
    public IdeaResponse submit(UUID actorId, SubmitIdeaRequest request) {
        var question =
                questions
                        .findById(request.questionId())
                        .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
        if (!ai.configured()) throw new ApiException(VocabularyError.IDEA_UNAVAILABLE, null);
        if (exercises.existsByUserIdAndStatus(actorId, IdeaStatus.SUBMITTED))
            throw new ApiException(VocabularyError.IDEA_IN_PROGRESS, null);
        var left = left(actorId);
        if (left.own() == 0) throw new ApiException(VocabularyError.IDEA_LIMIT_REACHED, null);
        // shortcut: answers of several learners at the same moment can pass this together and end a
        // few over the common limit, count them in one locked row once that costs real money.
        if (left.common() == 0) throw new ApiException(VocabularyError.IDEA_SOLD_OUT, null);
        limiter.check(LIMIT, actorId);

        var exercise = new IdeaExercise();
        exercise.setUserId(actorId);
        exercise.setQuestion(question);
        exercise.setTargetLevel(request.targetLevel());
        exercise.setLanguage(identity.explanationLocale(actorId));
        exercise.setAnswerText(request.answer());
        try {
            exercises.saveAndFlush(exercise);
        } catch (DataIntegrityViolationException e) {
            // Another click was faster, see uq_idea_exercise_waiting.
            throw new ApiException(VocabularyError.IDEA_IN_PROGRESS, null);
        }
        events.publishEvent(new IdeaSubmittedEvent(exercise.getId()));
        return mapper.toResponse(exercise, List.of());
    }

    @Override
    @Transactional(readOnly = true)
    public IdeaResponse get(UUID actorId, UUID exerciseId) {
        var exercise =
                exercises
                        .findByIdAndUserId(exerciseId, actorId)
                        .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
        var reused =
                exercise.getStatus() == IdeaStatus.FEEDBACK_READY
                        ? ReusePolicy.reused(
                                exercise.getAnswerText(),
                                terms.findEarlier(actorId, exerciseId, EARLIER))
                        : List.<String>of();
        return mapper.toResponse(exercise, reused);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<MissingTermResponse> terms(UUID actorId, ListMissingTermsRequest request) {
        return terms.findWords(actorId, PageRequest.of(request.page(), request.size()))
                .map(mapper::toResponse);
    }

    @Override
    @Transactional
    public MissingTermResponse saveTerm(UUID actorId, UUID exerciseId, UUID termId) {
        // The lock makes two clicks take turns, so the second one finds the first one's card.
        var term =
                exercises
                        .findLockedByIdAndUserId(exerciseId, actorId)
                        .flatMap(exercise ->
                                exercise.getTerms().stream()
                                        .filter(item -> item.getId().equals(termId))
                                        .findFirst())
                        .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
        if (term.getItem() == null)
            term.setItem(card(actorId, term).orElseGet(() -> addCard(actorId, term)));
        return mapper.toResponse(term);
    }

    @Override
    public void enqueue(UUID exerciseId) {
        jobs.<IdeaFeedbackJob>enqueue(
                JobIds.stable(IdeaFeedbackJob.KIND, exerciseId), job -> job.run(exerciseId));
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<IdeaWork> prepare(UUID exerciseId) {
        return exercises
                .findById(exerciseId)
                .filter(exercise -> exercise.getStatus() == IdeaStatus.SUBMITTED)
                .map(exercise ->
                        new IdeaWork(
                                exercise.getUserId(),
                                new IdeaWork.Input(
                                        exercise.getQuestion().getPromptEn(),
                                        exercise.getAnswerText(),
                                        exercise.getTargetLevel().name(),
                                        exercise.getLanguage())));
    }

    @Override
    @Transactional
    public void succeed(UUID exerciseId, String model, IdeaResult result) {
        var exercise = exercises.findLockedById(exerciseId).orElseThrow();
        if (exercise.getStatus() != IdeaStatus.SUBMITTED) return;
        exercise.setModel(model);
        if (!valid(result)) {
            finish(exercise, IdeaStatus.FAILED, "INVALID_FEEDBACK");
            return;
        }
        exercise.setPromptVersion(result.promptVersion());
        exercise.setFeedback(result.feedback());
        for (var missing : result.missing()) {
            var card = asCard(missing);
            var term = new MissingTerm(exercise, card.meaningVi(), card.term());
            // Missed again although it was saved: it needs no second card.
            card(exercise.getUserId(), term).ifPresent(term::setItem);
            exercise.getTerms().add(term);
        }
        finish(exercise, IdeaStatus.FEEDBACK_READY, null);
    }

    @Override
    @Transactional
    public void fail(UUID exerciseId, String reason) {
        var exercise = exercises.findLockedById(exerciseId).orElseThrow();
        if (exercise.getStatus() == IdeaStatus.SUBMITTED)
            finish(exercise, IdeaStatus.FAILED, reason);
    }

    private static void finish(IdeaExercise exercise, IdeaStatus status, String error) {
        exercise.setStatus(status);
        exercise.setError(error);
        exercise.setCompletedAt(Instant.now());
    }

    private Left left(UUID actorId) {
        var now = Instant.now();
        return Left.after(
                exercises.countByUserIdAndCreatedAtGreaterThanEqualAndStatusNot(
                        actorId,
                        Day.at(now, identity.timeZone(actorId)).start(),
                        IdeaStatus.FAILED),
                exercises.countByCreatedAtGreaterThanEqual(IdeaLimitPolicy.commonDay(now).start()));
    }

    private Optional<VocabItem> card(UUID actorId, MissingTerm term) {
        return terms
                .findCards(
                        actorId,
                        term.getTermVi().toLowerCase(Locale.ROOT),
                        term.getSuggestedEn().toLowerCase(Locale.ROOT),
                        Limit.of(1))
                .stream()
                .findFirst();
    }

    /** Into the deck that got the last one, or a new deck when it is gone or full. */
    private VocabItem addCard(UUID actorId, MissingTerm term) {
        var deckId =
                terms.findNewestCards(actorId, Limit.of(1)).stream()
                        .map(card -> card.getDeck().getId())
                        .filter(id -> items.countByDeckId(id) < DeckServiceImpl.MAX_ITEMS)
                        .findFirst()
                        .orElseGet(() ->
                                decks.create(
                                                actorId,
                                                new CreateDeckRequest(title(actorId), null, null))
                                        .id());
        var request = asCard(new IdeaResult.Missing(term.getTermVi(), term.getSuggestedEn()));
        var added = decks.addItems(actorId, deckId, new AddVocabItemsRequest(List.of(request)));
        var card = items.getReferenceById(added.getFirst().id());
        card.setSource(VocabSource.PHRASE_SAVED);
        return card;
    }

    private String title(UUID actorId) {
        return identity.explanationLocale(actorId).equals("en") ? "Missing words" : "Từ còn thiếu";
    }

    private static VocabItemRequest asCard(IdeaResult.Missing missing) {
        return new VocabItemRequest(
                missing.english(), missing.vietnamese(), null, null, null, null, null);
    }

    /** The service checks its answers too, but what is stored here is shown and saved for years. */
    private boolean valid(IdeaResult result) {
        return result.praise() != null
                && valid(result.sample())
                && valid(result.upgrade())
                && result.segments() != null
                && result.segments().stream()
                        .allMatch(segment ->
                                segment.text() != null
                                        && (segment.kind() == null
                                                || segment.kind() == IdeaMark.KEEP
                                                || segment.replacement() != null))
                && result.missing() != null
                // Every word can become a card.
                && result.missing().stream()
                        .allMatch(missing -> validator.validate(asCard(missing)).isEmpty());
    }

    private static boolean valid(IdeaFeedback.Version version) {
        return version != null
                && version.text() != null
                && version.translation() != null
                && version.note() != null;
    }
}
