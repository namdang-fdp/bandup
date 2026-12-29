package com.bandup.modules.practice.scoring.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.ai.AiGate;
import com.bandup.infrastructure.job.JobIds;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.modules.billing.api.BillingApi;
import com.bandup.modules.content.api.ContentApi;
import com.bandup.modules.content.api.dto.WritingTask;
import com.bandup.modules.control.api.ControlApi;
import com.bandup.modules.identity.api.IdentityApi;
import com.bandup.modules.practice.attempt.entity.Answer;
import com.bandup.modules.practice.attempt.entity.Attempt;
import com.bandup.modules.practice.attempt.entity.AttemptSection;
import com.bandup.modules.practice.enumType.Skill;
import com.bandup.modules.practice.event.AiGradingFinishedEvent;
import com.bandup.modules.practice.event.AiGradingRequestedEvent;
import com.bandup.modules.practice.policy.TextPolicy;
import com.bandup.modules.practice.scoring.dto.response.GradingResponse;
import com.bandup.modules.practice.scoring.entity.AiGrading;
import com.bandup.modules.practice.scoring.entity.GradingCriterion;
import com.bandup.modules.practice.scoring.entity.WritingGrade;
import com.bandup.modules.practice.scoring.entity.WritingWork;
import com.bandup.modules.practice.scoring.enumType.GradingRefusal;
import com.bandup.modules.practice.scoring.enumType.GradingStatus;
import com.bandup.modules.practice.scoring.enumType.WritingCriterion;
import com.bandup.modules.practice.scoring.exception.GradingError;
import com.bandup.modules.practice.scoring.job.WritingGradingJob;
import com.bandup.modules.practice.scoring.mapper.GradingMapper;
import com.bandup.modules.practice.scoring.policy.ScoringPolicy;
import com.bandup.modules.practice.scoring.repository.AiGradingRepository;
import com.bandup.modules.practice.scoring.service.GradingService;
import com.bandup.modules.practice.scoring.service.ScoringService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.scheduling.JobScheduler;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class GradingServiceImpl implements GradingService {
    private static final RateLimit LIMIT = new RateLimit("practice-grading", 10, 100);

    /** Describes a picture, so nobody can judge it without one. */
    private static final String REPORT = "WRITING_TASK1_ACADEMIC";

    private static final Set<String> SUPPORTED =
            Set.of(
                    "WRITING_LETTER",
                    "WRITING_ESSAY",
                    REPORT,
                    "WRITING_TASK1_GENERAL",
                    "WRITING_TASK2");

    /** As many as the AI service takes. */
    private static final int MAX_PICTURES = 3;

    ControlApi control;
    AiGate gate;
    AiGradingRepository gradings;
    ScoringService scoring;
    List<ScoringPolicy> policies;
    ContentApi content;
    IdentityApi identity;
    BillingApi billing;
    RateLimiter limiter;
    JobScheduler jobs;
    GradingMapper mapper;
    ApplicationEventPublisher events;

    @Override
    @Transactional
    public GradingResponse request(Attempt attempt, UUID questionId) {
        var answer =
                attempt.getSections().stream()
                        .flatMap(section -> section.getAnswers().stream())
                        .filter(item -> item.getQuestionId().equals(questionId))
                        .findFirst()
                        .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
        var policy = ScoringPolicy.of(policies, attempt.getExamCode());
        var live = gradings.findByAnswerIdAndStatusNot(answer.getId(), GradingStatus.FAILED);
        if (live.isPresent()) return mapper.toResponse(live.get(), policy.getWritingMax());

        refusal(attempt, answer)
                .ifPresent(refusal -> {
                    throw new ApiException(GradingError.valueOf(refusal.name()), null);
                });
        limiter.check(LIMIT, attempt.getUserId());

        var grading = new AiGrading();
        grading.setAnswer(answer);
        grading.setKind(Skill.WRITING);
        grading.setRubricCode(policy.getWritingRubric());
        grading.setLanguage(identity.explanationLocale(attempt.getUserId()));
        grading.setRequestedAt(now());
        // Written before the hold: billing's bulk updates may clear what is not flushed.
        gradings.saveAndFlush(grading);
        // In this transaction, so a refused or lost request never keeps a use.
        billing.hold(grading.getId(), attempt.getUserId(), BillingApi.WRITING_GRADING);
        events.publishEvent(new AiGradingRequestedEvent(grading.getId()));
        return mapper.toResponse(grading, policy.getWritingMax());
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, GradingResponse> latest(Attempt attempt) {
        var max = ScoringPolicy.of(policies, attempt.getExamCode()).getWritingMax();
        return gradings.findByAttempt(attempt.getId()).stream()
                .collect(
                        Collectors.toMap(
                                grading -> grading.getAnswer().getQuestionId(),
                                grading -> mapper.toResponse(grading, max),
                                (older, newer) -> newer));
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, GradingRefusal> refusals(Attempt attempt) {
        Map<UUID, GradingRefusal> refusals = new HashMap<>();
        for (var part : attempt.getSections()) {
            if (part.getSkill() != Skill.WRITING) continue;
            for (var answer : part.getAnswers())
                refusal(attempt, answer)
                        .ifPresent(refusal -> refusals.put(answer.getQuestionId(), refusal));
        }
        return refusals;
    }

    private Optional<GradingRefusal> refusal(Attempt attempt, Answer answer) {
        // First, so that nothing about grading shows while it is turned off.
        if (!gate.accepting() || !control.open(ControlApi.WRITING_GRADING, attempt.getUserId()))
            return Optional.of(GradingRefusal.GRADING_UNAVAILABLE);
        if (answer.getSection().getSkill() != Skill.WRITING)
            return Optional.of(GradingRefusal.GRADING_NOT_SUPPORTED);
        var task = content.writingTask(attempt.getTestId(), answer.getQuestionId());
        if (!gradable(task)) return Optional.of(GradingRefusal.GRADING_NOT_SUPPORTED);
        return blank(answer) ? Optional.of(GradingRefusal.WRITING_EMPTY) : Optional.empty();
    }

    private static boolean gradable(WritingTask task) {
        int pictures = task.images().size();
        return SUPPORTED.contains(task.type())
                && pictures <= MAX_PICTURES
                && (pictures > 0 || !task.type().equals(REPORT));
    }

    @Override
    public void enqueue(UUID gradingId) {
        jobs.<WritingGradingJob>enqueue(
                JobIds.stable(WritingGradingJob.KIND, gradingId), job -> job.run(gradingId));
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<WritingWork> prepare(UUID gradingId) {
        return gradings.findById(gradingId)
                .filter(grading -> grading.getStatus() == GradingStatus.QUEUED)
                .map(this::work);
    }

    private WritingWork work(AiGrading grading) {
        var answer = grading.getAnswer();
        var attempt = answer.getSection().getAttempt();
        var task = content.writingTask(attempt.getTestId(), answer.getQuestionId());
        return new WritingWork(
                attempt.getId(),
                attempt.getUserId(),
                new WritingWork.Input(
                        task.type(),
                        task.prompt(),
                        answer.getResponse().text(),
                        grading.getLanguage(),
                        task.images()));
    }

    @Override
    @Transactional
    public boolean succeed(Attempt attempt, UUID gradingId, String model, WritingGrade grade) {
        var grading = gradings.findLockedById(gradingId).orElseThrow();
        if (grading.getStatus() != GradingStatus.QUEUED) return false;
        var policy = ScoringPolicy.of(policies, attempt.getExamCode());
        grading.setModel(model);
        if (!valid(grade, policy)) {
            finish(grading, GradingStatus.FAILED, "INVALID_GRADE");
            return false;
        }
        var part = grading.getAnswer().getSection();
        var scores = scores(grade.criteria());
        grading.setPromptVersion(grade.promptVersion());
        grading.setCriteria(grade.criteria());
        grading.setFeedback(grade.feedback());
        grading.setOverallScore(policy.writing(Map.of(part.getPartCode(), scores)));
        finish(grading, GradingStatus.SUCCEEDED, null);
        scoring.gradeWritingPart(attempt, part, scores);
        return completeWriting(attempt);
    }

    @Override
    @Transactional
    public boolean gradeUnwritten(Attempt attempt) {
        return completeWriting(attempt);
    }

    /** Writes the skill once every essay is graded or blank. */
    private boolean completeWriting(Attempt attempt) {
        var graded =
                gradings.findByAttempt(attempt.getId()).stream()
                        .filter(grading -> grading.getStatus() == GradingStatus.SUCCEEDED)
                        .collect(
                                Collectors.toMap(
                                        grading -> grading.getAnswer().getId(),
                                        grading -> scores(grading.getCriteria())));
        Map<AttemptSection, List<BigDecimal>> parts = new HashMap<>();
        for (var part : attempt.getSections()) {
            if (part.getSkill() != Skill.WRITING) continue;
            // Publishing demands exactly one question per writing part.
            var answer = part.getAnswers().getFirst();
            var scores = graded.get(answer.getId());
            if (scores == null && !blank(answer)) return false;
            parts.put(part, scores == null ? List.of() : scores);
        }
        // Each essay has its grade, but only the test knows how they make one score.
        if (!content.exists(attempt.getTestId())) return false;
        parts.forEach((part, scores) -> {
            if (scores.isEmpty()) scoring.gradeWritingPart(attempt, part, scores);
        });
        scoring.gradeWriting(
                attempt,
                content.outline(attempt.getTestId()),
                parts.entrySet().stream()
                        .collect(
                                Collectors.toMap(
                                        part -> part.getKey().getPartCode(), Map.Entry::getValue)));
        return true;
    }

    @Override
    @Transactional
    public void fail(UUID gradingId, String reason) {
        var grading = gradings.findLockedById(gradingId).orElseThrow();
        if (grading.getStatus() == GradingStatus.QUEUED)
            finish(grading, GradingStatus.FAILED, reason);
    }

    private void finish(AiGrading grading, GradingStatus status, String error) {
        grading.setStatus(status);
        grading.setError(error);
        grading.setCompletedAt(now());
        events.publishEvent(
                new AiGradingFinishedEvent(
                        grading.getId(),
                        grading.getAnswer().getSection().getAttempt().getId(),
                        status == GradingStatus.SUCCEEDED));
    }

    private static boolean valid(WritingGrade grade, ScoringPolicy policy) {
        var criteria = grade.criteria();
        var feedback = grade.feedback();
        if (criteria == null || feedback == null || criteria.stream().anyMatch(Objects::isNull))
            return false;
        var codes = criteria.stream().map(GradingCriterion::code).collect(Collectors.toSet());
        return criteria.size() == WritingCriterion.values().length
                && codes.equals(Set.of(WritingCriterion.values()))
                && criteria.stream()
                        .allMatch(item ->
                                item.comment() != null && policy.allowsWriting(item.score()))
                && feedback.summary() != null
                && feedback.strengths() != null
                && feedback.corrections() != null
                && feedback.phrases() != null;
    }

    private static List<BigDecimal> scores(List<GradingCriterion> criteria) {
        return criteria.stream().map(GradingCriterion::score).toList();
    }

    /** Punctuation alone is not writing either. */
    private static boolean blank(Answer answer) {
        var response = answer.getResponse();
        return response == null || TextPolicy.normalize(response.text()).isEmpty();
    }

    /** As precise as Postgres stores it, so a reply equals what is read back later. */
    private static Instant now() {
        return Instant.now().truncatedTo(ChronoUnit.MICROS);
    }
}
