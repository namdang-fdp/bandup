package com.bandup.modules.analytics.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.modules.analytics.dto.request.ConfirmConfidenceRequest;
import com.bandup.modules.analytics.dto.request.RecordEventsRequest;
import com.bandup.modules.analytics.dto.request.RecordEventsRequest.Given;
import com.bandup.modules.analytics.dto.response.AttemptAnalysisResponse;
import com.bandup.modules.analytics.entity.AttemptAnalysis;
import com.bandup.modules.analytics.entity.QuestionSignal;
import com.bandup.modules.analytics.entity.SkillProgress;
import com.bandup.modules.analytics.entity.UserBaseline;
import com.bandup.modules.analytics.enumType.AnalysisStatus;
import com.bandup.modules.analytics.enumType.Confidence;
import com.bandup.modules.analytics.enumType.Confirmation;
import com.bandup.modules.analytics.enumType.ExamCode;
import com.bandup.modules.analytics.enumType.Skill;
import com.bandup.modules.analytics.exception.AnalyticsError;
import com.bandup.modules.analytics.mapper.AnalysisMapper;
import com.bandup.modules.analytics.policy.ConfidencePolicy;
import com.bandup.modules.analytics.policy.ConfidencePolicy.Baseline;
import com.bandup.modules.analytics.policy.ConfidencePolicy.Trace;
import com.bandup.modules.analytics.policy.ProgressPolicy;
import com.bandup.modules.analytics.repository.AttemptAnalysisRepository;
import com.bandup.modules.analytics.repository.AttemptEventRepository;
import com.bandup.modules.analytics.repository.QuestionSignalRepository;
import com.bandup.modules.analytics.repository.SkillProgressRepository;
import com.bandup.modules.analytics.repository.UserBaselineRepository;
import com.bandup.modules.analytics.service.AnalysisService;
import com.bandup.modules.content.api.ContentApi;
import com.bandup.modules.content.api.dto.TestKey;
import com.bandup.modules.practice.api.PracticeApi;
import com.bandup.modules.practice.api.dto.AttemptReport;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AnalysisServiceImpl implements AnalysisService {
    private static final RateLimit EVENTS_LIMIT = new RateLimit("analytics-events", 30, 5_000);
    private static final int MAX_CHARACTERS = 256 * 1024;
    private static final int MAX_EVENTS = 10_000;

    /** A clock outside these years is broken, and Postgres does not store every Instant. */
    private static final Instant OLDEST = Instant.parse("2020-01-01T00:00:00Z");

    private static final Instant NEWEST = Instant.parse("2100-01-01T00:00:00Z");

    AttemptEventRepository events;
    AttemptAnalysisRepository analyses;
    QuestionSignalRepository signals;
    SkillProgressRepository progress;
    UserBaselineRepository baselines;
    PracticeApi practice;
    ContentApi content;
    AnalysisMapper mapper;
    RateLimiter limiter;
    PlatformTransactionManager transactions;

    @Override
    public void record(UUID actorId, RecordEventsRequest request) {
        limiter.check(EVENTS_LIMIT, actorId);
        var report = owned(actorId, request.attemptId());
        check(report, request.events());
        create(report);
        new TransactionTemplate(transactions)
                .executeWithoutResult(status -> store(actorId, request));
    }

    private void store(UUID actorId, RecordEventsRequest request) {
        var analysis = analyses.findLockedByAttemptId(request.attemptId()).orElseThrow();
        var received = now();
        // Ids are the client's word: one that exists, whoever has it, is never written again.
        var known =
                new HashSet<>(
                        events.findKnownIds(
                                request.events().stream()
                                        .map(RecordEventsRequest.Event::id)
                                        .toList()));
        var fresh =
                request.events().stream()
                        .filter(event -> known.add(event.id()))
                        .map(event -> {
                            var row =
                                    mapper.toEntity(event, actorId, request.attemptId(), received);
                            if (row.getClientTs().isBefore(OLDEST)
                                    || row.getClientTs().isAfter(NEWEST)) row.setClientTs(received);
                            return row;
                        })
                        .toList();
        if (fresh.isEmpty()) return;
        if (events.countByAttemptId(request.attemptId()) + fresh.size() > MAX_EVENTS)
            throw new ApiException(AnalyticsError.TOO_MANY_EVENTS, null);
        events.saveAllAndFlush(fresh);
        compute(analysis);
    }

    private void check(AttemptReport report, List<RecordEventsRequest.Event> events) {
        var sections =
                report.sections().stream()
                        .collect(
                                Collectors.toMap(
                                        AttemptReport.Section::id,
                                        section ->
                                                section.questions().stream()
                                                        .map(AttemptReport.Question::id)
                                                        .collect(Collectors.toSet())));
        long characters = 0;
        for (var event : events) {
            var section = event.sectionId();
            var question = event.questionId();
            boolean here =
                    section == null
                            ? question == null
                            : sections.containsKey(section)
                                    && (question == null
                                            || sections.get(section).contains(question));
            var row = mapper.toEntity(event, report.userId(), report.id(), event.clientTs());
            if (!here || !ConfidencePolicy.complete(row))
                throw new ApiException(CommonError.INVALID_REQUEST, null);
            var payload = event.payload();
            characters += length(payload.text()) + length(payload.from()) + length(payload.to());
        }
        if (characters > MAX_CHARACTERS) throw new ApiException(CommonError.INVALID_REQUEST, null);
    }

    private static long length(String text) {
        return text == null ? 0 : text.length();
    }

    private static long length(Given given) {
        return given == null
                ? 0
                : given.text().length() + given.choices().stream().mapToLong(String::length).sum();
    }

    @Override
    @Transactional
    public void refresh(UUID attemptId) {
        create(practice.attempt(attemptId));
        compute(analyses.findLockedByAttemptId(attemptId).orElseThrow());
    }

    /**
     * The row has to be committed before anyone can wait for its lock. When two come first at once,
     * either row will do.
     */
    private void create(AttemptReport report) {
        if (analyses.existsById(report.id())) return;
        var analysis = new AttemptAnalysis();
        analysis.setAttemptId(report.id());
        analysis.setUserId(report.userId());
        analysis.setTestId(report.testId());
        analysis.setExamCode(ExamCode.valueOf(report.examCode()));
        var alone = new TransactionTemplate(transactions);
        alone.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        try {
            alone.executeWithoutResult(status -> analyses.saveAndFlush(analysis));
        } catch (DataIntegrityViolationException e) {
            if (!analyses.existsById(report.id())) throw e;
        }
    }

    /** Needs the lock on the row. */
    private void compute(AttemptAnalysis analysis) {
        // Read behind the lock: it may have been submitted while this one waited.
        var report = practice.attempt(analysis.getAttemptId());
        if (report.submittedAt() == null) return;
        // Only the test knows the types. What was computed before stays.
        if (!content.exists(report.testId())) return;
        var types = questionTypes(report);
        // With the drafts too: without them their places would look like lost events.
        var traces = ConfidencePolicy.traces(events.findByAttemptId(report.id()));
        var rows =
                signals.findByAttemptId(report.id()).stream()
                        .collect(
                                Collectors.toMap(
                                        QuestionSignal::getQuestionId, Function.identity()));
        Map<String, Baseline> usual = new HashMap<>();
        List<QuestionSignal> all = new ArrayList<>();
        for (var section : report.sections()) {
            var skill = Skill.valueOf(section.skill());
            for (var question : section.questions()) {
                String type = types.get(question.id());
                var baseline =
                        usual.computeIfAbsent(
                                skill + " " + type,
                                key ->
                                        Baseline.of(
                                                signals.findTimes(
                                                        report.userId(),
                                                        skill,
                                                        type,
                                                        report.submittedAt())));
                var signal = rows.getOrDefault(question.id(), new QuestionSignal());
                signal.setUserId(report.userId());
                signal.setAttemptId(report.id());
                signal.setQuestionId(question.id());
                signal.setSkill(skill);
                signal.setPartCode(section.partCode());
                signal.setQuestionType(type);
                signal.setCorrect(question.correct());
                fill(signal, traces.getOrDefault(question.id(), Trace.UNSEEN), question, baseline);
                all.add(signal);
            }
        }
        signals.saveAllAndFlush(all);
        analysis.setSubmittedAt(report.submittedAt());
        analysis.setRuleVersion(ConfidencePolicy.VERSION);
        analysis.setComputedAt(now());
        saveScores(analysis, report, all);
        saveBaselines(report.userId(), all);
    }

    private static void fill(
            QuestionSignal signal,
            Trace trace,
            AttemptReport.Question question,
            Baseline baseline) {
        // Writing has no right and wrong to be sure of.
        boolean judged = question.correct() != null;
        var guess =
                ConfidencePolicy.guess(
                        trace,
                        judged && question.answered(),
                        signal.getSkill() == Skill.READING,
                        baseline);
        signal.setTimeToFirstMs(trace.timeToFirstMs());
        signal.setTotalTimeMs(trace.totalTimeMs());
        signal.setChangeCount(trace.changes());
        signal.setRevisitCount(trace.returns());
        signal.setInferredConfidence(guess.confidence());
        signal.setReasons(guess.reasons());
        signal.setRuleVersion(ConfidencePolicy.VERSION);
        signal.setComputedAt(now());
    }

    /** The shape of each question: ONE, MANY, TEXT or OPEN. Finer types stay inside content. */
    private Map<UUID, String> questionTypes(AttemptReport report) {
        return content.key(report.testId()).sections().stream()
                .flatMap(section -> section.groups().stream())
                .flatMap(group -> group.questions().stream())
                .collect(Collectors.toMap(TestKey.Question::id, TestKey.Question::shape));
    }

    /** A skill without a score still says how sure the learner was. */
    private void saveScores(
            AttemptAnalysis analysis, AttemptReport report, List<QuestionSignal> all) {
        var rows =
                progress.findByAttemptId(report.id()).stream()
                        .collect(Collectors.toMap(SkillProgress::getSkill, Function.identity()));
        var scores =
                report.scores().stream()
                        .filter(score -> score.scaledScore() != null)
                        .collect(
                                Collectors.toMap(
                                        score -> Skill.valueOf(score.skill()),
                                        AttemptReport.Score::scaledScore));
        var bySkill = all.stream().collect(Collectors.groupingBy(QuestionSignal::getSkill));
        bySkill.forEach((skill, own) -> {
            var row = rows.getOrDefault(skill, new SkillProgress());
            row.setUserId(report.userId());
            row.setAttemptId(report.id());
            row.setExamCode(analysis.getExamCode());
            row.setMode(report.mode());
            row.setSkill(skill);
            row.setScaledScore(scores.get(skill));
            row.setSureRatio(sureRatio(own));
            row.setRecordedAt(report.submittedAt());
            progress.save(row);
        });
    }

    private static BigDecimal sureRatio(Collection<QuestionSignal> all) {
        var known = all.stream().map(QuestionSignal::getConfidence).filter(c -> c != null).toList();
        if (known.isEmpty()) return null;
        return ProgressPolicy.ratio(
                known.stream().filter(c -> c == Confidence.SURE).count(), known.size());
    }

    private void saveBaselines(UUID userId, List<QuestionSignal> all) {
        record Kind(Skill skill, String type) {}
        all.stream()
                .filter(signal -> signal.getTotalTimeMs() != null)
                .map(signal -> new Kind(signal.getSkill(), signal.getQuestionType()))
                .distinct()
                .forEach(kind -> {
                    var usual =
                            Baseline.of(
                                    signals.findTimes(userId, kind.skill(), kind.type(), NEWEST));
                    var row =
                            baselines
                                    .findByUserIdAndSkillAndQuestionType(
                                            userId, kind.skill(), kind.type())
                                    .orElseGet(UserBaseline::new);
                    row.setUserId(userId);
                    row.setSkill(kind.skill());
                    row.setQuestionType(kind.type());
                    row.setMedianTimeMs(usual.medianMs());
                    row.setSampleSize(usual.sampleSize());
                    row.setUpdatedAt(now());
                    baselines.save(row);
                });
    }

    @Override
    @Transactional(readOnly = true)
    public AttemptAnalysisResponse get(UUID actorId, UUID attemptId) {
        var analysis = analyses.findByAttemptIdAndUserId(attemptId, actorId);
        if (analysis.isEmpty()) owned(actorId, attemptId);
        // It tells which answers were right, also while the learner takes the test again.
        else content.checkExamSeal(actorId, analysis.get().getTestId());
        return analysis.filter(row -> row.getComputedAt() != null)
                .map(this::toResponse)
                .orElseGet(() ->
                        new AttemptAnalysisResponse(
                                attemptId, AnalysisStatus.PENDING, Confirmation.OPEN, List.of()));
    }

    @Override
    @Transactional
    public AttemptAnalysisResponse confirm(
            UUID actorId, UUID attemptId, ConfirmConfidenceRequest request) {
        content.checkExamSeal(actorId, owned(actorId, attemptId).testId());
        var analysis =
                analyses.findLockedByAttemptId(attemptId)
                        .filter(row -> row.getComputedAt() != null)
                        .orElseThrow(
                                () -> new ApiException(AnalyticsError.ANALYSIS_NOT_READY, null));
        if (request.skipped()) {
            // Passing by later does not undo what was said before.
            if (analysis.getConfirmation() == Confirmation.OPEN)
                analysis.setConfirmation(Confirmation.SKIPPED);
            return toResponse(analysis);
        }
        var all = signals.findByAttemptId(attemptId);
        var judged =
                all.stream()
                        .filter(signal -> signal.getCorrect() != null)
                        .collect(
                                Collectors.toMap(
                                        QuestionSignal::getQuestionId, Function.identity()));
        for (var answer : request.answers()) {
            var signal = judged.get(answer.questionId());
            if (signal == null) throw new ApiException(CommonError.INVALID_REQUEST, null);
            signal.setConfirmedConfidence(answer.confidence());
            signal.setConfirmedAt(now());
        }
        analysis.setConfirmation(Confirmation.CONFIRMED);
        var bySkill = all.stream().collect(Collectors.groupingBy(QuestionSignal::getSkill));
        for (var row : progress.findByAttemptId(attemptId))
            row.setSureRatio(sureRatio(bySkill.get(row.getSkill())));
        return toResponse(analysis);
    }

    private AttemptAnalysisResponse toResponse(AttemptAnalysis analysis) {
        return new AttemptAnalysisResponse(
                analysis.getAttemptId(),
                AnalysisStatus.READY,
                analysis.getConfirmation(),
                signals.findByAttemptId(analysis.getAttemptId()).stream()
                        .filter(signal -> signal.getCorrect() != null)
                        .map(mapper::toResponse)
                        .toList());
    }

    /** Another learner's attempt looks like an unknown id. */
    private AttemptReport owned(UUID actorId, UUID attemptId) {
        var report = practice.attempt(attemptId);
        if (!report.userId().equals(actorId)) throw new ApiException(CommonError.NOT_FOUND, null);
        return report;
    }

    /** As precise as Postgres stores it. */
    private static Instant now() {
        return Instant.now().truncatedTo(ChronoUnit.MICROS);
    }
}
