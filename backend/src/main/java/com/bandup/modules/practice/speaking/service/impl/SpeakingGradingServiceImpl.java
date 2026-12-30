package com.bandup.modules.practice.speaking.service.impl;

import com.bandup.infrastructure.job.JobIds;
import com.bandup.modules.identity.api.IdentityApi;
import com.bandup.modules.practice.event.SpeakingAnswersRequestedEvent;
import com.bandup.modules.practice.event.SpeakingFinishedEvent;
import com.bandup.modules.practice.event.SpeakingGradingRequestedEvent;
import com.bandup.modules.practice.scoring.enumType.GradingStatus;
import com.bandup.modules.practice.speaking.dto.response.SpeakingSessionResponse;
import com.bandup.modules.practice.speaking.entity.AnswerFeedback;
import com.bandup.modules.practice.speaking.entity.SpeakingAnswer;
import com.bandup.modules.practice.speaking.entity.SpeakingGrade;
import com.bandup.modules.practice.speaking.entity.SpeakingGrading;
import com.bandup.modules.practice.speaking.entity.SpeakingMark;
import com.bandup.modules.practice.speaking.entity.SpeakingSession;
import com.bandup.modules.practice.speaking.entity.SpeakingWork;
import com.bandup.modules.practice.speaking.enumType.SpeakingCriterion;
import com.bandup.modules.practice.speaking.job.SpeakingAnswersJob;
import com.bandup.modules.practice.speaking.job.SpeakingGradingJob;
import com.bandup.modules.practice.speaking.mapper.SpeakingMapper;
import com.bandup.modules.practice.speaking.policy.SpeakingAnswerPolicy;
import com.bandup.modules.practice.speaking.policy.SpeakingRubricPolicy;
import com.bandup.modules.practice.speaking.policy.SpeechMeasurePolicy;
import com.bandup.modules.practice.speaking.repository.SpeakingAnswerRepository;
import com.bandup.modules.practice.speaking.repository.SpeakingGradingRepository;
import com.bandup.modules.practice.speaking.service.SpeakingGradingService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.scheduling.JobScheduler;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashSet;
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
public class SpeakingGradingServiceImpl implements SpeakingGradingService {
    // What ai-service accepts.
    private static final int MAX_ANSWERS = 60;
    private static final int MAX_QUESTION = 5000;
    private static final int MAX_ANSWER = 10_000;

    SpeakingGradingRepository gradings;
    SpeakingAnswerRepository answers;
    IdentityApi identity;
    JobScheduler jobs;
    SpeakingMapper mapper;
    SpeakingAnswerPolicy policy;
    ApplicationEventPublisher events;

    @Override
    @Transactional
    public void request(SpeakingSession session) {
        var last = latest(List.of(session.getId())).get(session.getId());
        if (last != null && last.getStatus() != GradingStatus.FAILED) return;
        var grading = new SpeakingGrading();
        grading.setSession(session);
        grading.setRubricCode(SpeakingRubricPolicy.of(session.getExamCode()).getCode());
        grading.setLanguage(identity.explanationLocale(session.getUserId()));
        grading.setRequestedAt(now());
        gradings.save(grading);
        events.publishEvent(new SpeakingGradingRequestedEvent(grading.getId()));
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, SpeakingGrading> latest(Collection<UUID> sessionIds) {
        return gradings.findBySessions(sessionIds).stream()
                .collect(
                        Collectors.toMap(
                                grading -> grading.getSession().getId(),
                                Function.identity(),
                                (older, newer) -> newer));
    }

    @Override
    public SpeakingSessionResponse.Grading toResponse(
            SpeakingSession session, SpeakingGrading grading, List<SpeakingAnswer> given) {
        return mapper.toResponse(
                grading,
                SpeakingRubricPolicy.of(session.getExamCode()).getMax(),
                answersStatus(grading, given),
                policy.readAloud());
    }

    private static GradingStatus answersStatus(
            SpeakingGrading grading, List<SpeakingAnswer> given) {
        if (grading.getAnswers() == null) return null;
        if (grading.getAnswersRequestId() != null) return GradingStatus.QUEUED;
        return without(grading, given).isEmpty() ? GradingStatus.SUCCEEDED : GradingStatus.FAILED;
    }

    /** Not what nobody could understand, which is not the learner's silence. */
    private static List<SpeakingAnswer> gradable(List<SpeakingAnswer> given) {
        return given.stream()
                .filter(answer -> answer.getPhrases() != null)
                .limit(MAX_ANSWERS)
                .toList();
    }

    private static List<SpeakingAnswer> without(
            SpeakingGrading grading, List<SpeakingAnswer> given) {
        var known =
                grading.getAnswers().stream().map(AnswerFeedback::turn).collect(Collectors.toSet());
        return gradable(given).stream()
                .filter(answer -> !known.contains(answer.getTurn()))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public boolean lacksAnswers(SpeakingGrading grading) {
        return answersStatus(grading, given(grading)) == GradingStatus.FAILED;
    }

    private List<SpeakingAnswer> given(SpeakingGrading grading) {
        return answers.findBySessionIdOrderByTurn(grading.getSession().getId());
    }

    @Override
    @Transactional
    public void requestAnswers(SpeakingGrading grading) {
        grading.setAnswersRequestId(UUID.randomUUID());
        grading.setAnswersRequestedAt(now());
        gradings.save(grading);
        events.publishEvent(
                new SpeakingAnswersRequestedEvent(grading.getId(), grading.getAnswersRequestId()));
    }

    @Override
    public void enqueueAnswers(UUID gradingId, UUID requestId) {
        jobs.<SpeakingAnswersJob>enqueue(
                JobIds.stable(SpeakingAnswersJob.KIND, requestId),
                job -> job.run(gradingId, requestId));
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<SpeakingWork> prepareAnswers(UUID gradingId, UUID requestId) {
        return gradings.findById(gradingId)
                .filter(grading -> requestId.equals(grading.getAnswersRequestId()))
                .map(grading -> work(grading, without(grading, given(grading)), graded(grading)));
    }

    private static SpeakingWork.Graded graded(SpeakingGrading grading) {
        // The service judges no pronunciation, so it knows no score for it either.
        var marks =
                grading.getCriteria().stream()
                        .collect(
                                Collectors.partitioningBy(
                                        mark -> mark.code() == SpeakingCriterion.PRONUNCIATION));
        return new SpeakingWork.Graded(
                marks.get(false),
                marks.get(true).stream().map(SpeakingMark::comment).findFirst().orElse(""),
                grading.getFeedback());
    }

    @Override
    @Transactional
    public void endAnswers(UUID gradingId, UUID requestId, SpeakingGrade grade) {
        var grading = gradings.findLockedById(gradingId).orElseThrow();
        if (!requestId.equals(grading.getAnswersRequestId())) return;
        grading.endAnswersRequest();
        if (grade == null) return;
        var missing =
                without(grading, given(grading)).stream()
                        .map(SpeakingAnswer::getTurn)
                        .collect(Collectors.toSet());
        grading.setAnswers(
                Stream.concat(grading.getAnswers().stream(), usable(grade, missing).stream())
                        .sorted(Comparator.comparing(AnswerFeedback::turn))
                        .toList());
    }

    /** Null, as from before there was any, when the service does not know about it. */
    private static List<AnswerFeedback> usable(SpeakingGrade grade, Set<Integer> turns) {
        if (grade.answers() == null) return null;
        var left = new HashSet<>(turns);
        return grade.answers().stream()
                .filter(item -> item != null && item.complete() && left.remove(item.turn()))
                .toList();
    }

    @Override
    public void enqueue(UUID gradingId) {
        jobs.<SpeakingGradingJob>enqueue(
                JobIds.stable(SpeakingGradingJob.KIND, gradingId), job -> job.run(gradingId));
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<SpeakingWork> prepare(UUID gradingId) {
        return gradings.findById(gradingId)
                .filter(grading -> grading.getStatus() == GradingStatus.QUEUED)
                .map(grading -> work(grading, gradable(given(grading)), null));
    }

    private SpeakingWork work(
            SpeakingGrading grading, List<SpeakingAnswer> asked, SpeakingWork.Graded graded) {
        var session = grading.getSession();
        var measures = SpeechMeasurePolicy.measure(given(grading));
        return new SpeakingWork(
                session.getUserId(),
                new SpeakingWork.Input(
                        session.getExamCode().name(),
                        grading.getLanguage(),
                        asked.stream().map(SpeakingGradingServiceImpl::material).toList(),
                        measures.wordsPerMinute(),
                        measures.longPauses(),
                        measures.fillers(),
                        measures.weakWords(),
                        graded));
    }

    private static SpeakingWork.Answer material(SpeakingAnswer answer) {
        String code = answer.getPartCode();
        return new SpeakingWork.Answer(
                answer.getTurn(),
                Character.getNumericValue(code.charAt(code.length() - 1)),
                cut(answer.getQuestion(), MAX_QUESTION),
                cut(answer.text(), MAX_ANSWER));
    }

    private static String cut(String text, int length) {
        return text.length() <= length ? text : text.substring(0, length);
    }

    @Override
    @Transactional
    public void succeed(UUID gradingId, String model, SpeakingGrade grade) {
        var grading = gradings.findLockedById(gradingId).orElseThrow();
        if (grading.getStatus() != GradingStatus.QUEUED) return;
        var rubric = SpeakingRubricPolicy.of(grading.getSession().getExamCode());
        grading.setModel(model);
        if (!valid(grade, rubric)) {
            finish(grading, GradingStatus.FAILED, "INVALID_GRADE");
            return;
        }
        var marks = marks(grading.getSession(), grade, rubric);
        grading.setPromptVersion(grade.promptVersion());
        grading.setCriteria(marks);
        grading.setFeedback(grade.feedback());
        var turns =
                gradable(given(grading)).stream()
                        .map(SpeakingAnswer::getTurn)
                        .collect(Collectors.toSet());
        grading.setAnswers(usable(grade, turns));
        grading.setWeakestTurn(turns.contains(grade.weakest()) ? grade.weakest() : null);
        grading.setOverallScore(rubric.overall(marks.stream().map(SpeakingMark::score).toList()));
        finish(grading, GradingStatus.SUCCEEDED, null);
    }

    /**
     * The pronunciation is measured, not judged. Without any measure it is left out of the mean.
     */
    private List<SpeakingMark> marks(
            SpeakingSession session, SpeakingGrade grade, SpeakingRubricPolicy rubric) {
        var judged =
                grade.criteria().stream()
                        .collect(Collectors.toMap(SpeakingMark::code, Function.identity()));
        Double accuracy =
                SpeechMeasurePolicy.measure(answers.findBySessionIdOrderByTurn(session.getId()))
                        .accuracy();
        var marks = new ArrayList<SpeakingMark>();
        for (var code : rubric.getCriteria())
            if (code != SpeakingCriterion.PRONUNCIATION) marks.add(judged.get(code));
            else if (accuracy != null)
                marks.add(
                        new SpeakingMark(
                                code, rubric.pronunciation(accuracy), grade.pronunciation()));
        return marks;
    }

    private static boolean valid(SpeakingGrade grade, SpeakingRubricPolicy rubric) {
        var criteria = grade.criteria();
        var feedback = grade.feedback();
        if (criteria == null
                || feedback == null
                || grade.pronunciation() == null
                || criteria.stream().anyMatch(Objects::isNull)) return false;
        var expected =
                rubric.getCriteria().stream()
                        .filter(code -> code != SpeakingCriterion.PRONUNCIATION)
                        .collect(Collectors.toSet());
        return criteria.size() == expected.size()
                && criteria.stream()
                        .map(SpeakingMark::code)
                        .collect(Collectors.toSet())
                        .equals(expected)
                && criteria.stream()
                        .allMatch(mark -> mark.comment() != null && rubric.allows(mark.score()))
                && feedback.summary() != null
                && feedback.strengths() != null
                && feedback.corrections() != null
                && feedback.phrases() != null;
    }

    @Override
    @Transactional
    public void fail(UUID gradingId, String reason) {
        var grading = gradings.findLockedById(gradingId).orElseThrow();
        if (grading.getStatus() == GradingStatus.QUEUED)
            finish(grading, GradingStatus.FAILED, reason);
    }

    private void finish(SpeakingGrading grading, GradingStatus status, String error) {
        grading.setStatus(status);
        grading.setError(error);
        grading.setCompletedAt(now());
        var session = grading.getSession();
        events.publishEvent(
                new SpeakingFinishedEvent(
                        session.getId(),
                        session.getUserId(),
                        session.getAttemptSectionId(),
                        status == GradingStatus.SUCCEEDED));
    }

    /** As precise as Postgres stores it, so a reply equals what is read back later. */
    private static Instant now() {
        return Instant.now().truncatedTo(ChronoUnit.MICROS);
    }
}
