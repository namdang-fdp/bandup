package com.bandup.modules.analytics.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.modules.analytics.dto.request.ReadProgressRequest;
import com.bandup.modules.analytics.dto.request.ReportScoresRequest;
import com.bandup.modules.analytics.dto.response.ProgressResponse;
import com.bandup.modules.analytics.dto.response.ProgressResponse.Point;
import com.bandup.modules.analytics.dto.response.ProgressResponse.Start;
import com.bandup.modules.analytics.entity.AttemptAnalysis;
import com.bandup.modules.analytics.entity.QuestionSignal;
import com.bandup.modules.analytics.entity.ReportedScore;
import com.bandup.modules.analytics.entity.SkillProgress;
import com.bandup.modules.analytics.enumType.Confidence;
import com.bandup.modules.analytics.enumType.ExamCode;
import com.bandup.modules.analytics.enumType.Skill;
import com.bandup.modules.analytics.enumType.StartSource;
import com.bandup.modules.analytics.policy.ProgressPolicy;
import com.bandup.modules.analytics.policy.ProgressPolicy.PartMarks;
import com.bandup.modules.analytics.repository.AttemptAnalysisRepository;
import com.bandup.modules.analytics.repository.QuestionSignalRepository;
import com.bandup.modules.analytics.repository.ReportedScoreRepository;
import com.bandup.modules.analytics.repository.SkillProgressRepository;
import com.bandup.modules.analytics.service.ProgressService;
import com.bandup.modules.identity.api.IdentityApi;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashSet;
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
public class ProgressServiceImpl implements ProgressService {
    private static final RateLimit REPORT_LIMIT = new RateLimit("reported-scores", 10, 50);

    /** AttemptMode of practice, as its report gives it. */
    private static final String PLACEMENT = "PLACEMENT";

    AttemptAnalysisRepository analyses;
    QuestionSignalRepository signals;
    SkillProgressRepository progress;
    ReportedScoreRepository reported;
    IdentityApi identity;
    RateLimiter limiter;

    /** One part of one attempt, and whether the learner had seen that part before. */
    private record Part(UUID attemptId, String code, boolean first, List<QuestionSignal> marks) {}

    // shortcut: reads every signal of the learner, about 40 a skill for each attempt. Limit it to
    // recent attempts when somebody has hundreds.
    @Override
    @Transactional(readOnly = true)
    public ProgressResponse get(UUID actorId, ReadProgressRequest request) {
        BigDecimal score = null;
        if (request.target() != null) {
            score = ProgressPolicy.score(request.exam(), request.target());
            if (score == null) throw new ApiException(CommonError.INVALID_REQUEST, null);
        }
        var goal = score;
        var all =
                analyses.findByUserIdAndComputedAtNotNullOrderBySubmittedAtAscAttemptIdAsc(actorId);
        var told = reported.findCurrent(actorId);
        var exams =
                Stream.concat(
                                all.stream().map(AttemptAnalysis::getExamCode),
                                told.stream().map(ReportedScore::getExamCode))
                        .distinct()
                        .sorted()
                        .toList();
        var mine = all.stream().filter(one -> one.getExamCode() == request.exam()).toList();
        var scores = progress.findByUserIdOrderByRecordedAtAscAttemptIdAsc(actorId);
        var placements = scores.stream().filter(row -> row.getMode().equals(PLACEMENT)).toList();
        var placed =
                placements.stream().map(SkillProgress::getAttemptId).collect(Collectors.toSet());
        var starts = starts(request.exam(), placements, told, identity.timeZone(actorId));
        var parts = parts(mine, signals.findByUserId(actorId), placed);
        // A short paper of mixed levels is no measure for whole tests, nor for one part of them.
        var rows =
                scores.stream()
                        .filter(row -> row.getExamCode() == request.exam())
                        .filter(row -> !placed.contains(row.getAttemptId()))
                        .collect(Collectors.groupingBy(SkillProgress::getSkill));
        var skills =
                Arrays.stream(Skill.values())
                        .filter(skill -> rows.containsKey(skill) || starts.containsKey(skill))
                        .map(skill ->
                                skill(
                                        skill,
                                        rows.getOrDefault(skill, List.of()),
                                        parts.getOrDefault(skill, List.of()),
                                        goal,
                                        starts.get(skill)))
                        .toList();
        return new ProgressResponse(request.exam(), exams, skills);
    }

    /** By skill: what the learner did last, on the scale of this exam if there is any. */
    private static Map<Skill, Start> starts(
            ExamCode exam, List<SkillProgress> placements, List<ReportedScore> told, ZoneId zone) {
        record Said(Skill skill, Instant at, Start start) {}
        var placed =
                placements.stream()
                        .filter(row -> row.getScaledScore() != null)
                        .map(row ->
                                new Said(
                                        row.getSkill(),
                                        row.getRecordedAt(),
                                        new Start(
                                                row.getExamCode(),
                                                row.getScaledScore(),
                                                StartSource.PLACEMENT,
                                                LocalDate.ofInstant(row.getRecordedAt(), zone))));
        var brought =
                told.stream()
                        .map(row ->
                                new Said(
                                        row.getSkill(),
                                        row.getReportedAt(),
                                        new Start(
                                                row.getExamCode(),
                                                row.getScore(),
                                                StartSource.REPORTED,
                                                row.getTakenOn())));
        return Stream.concat(placed, brought)
                .sorted(
                        Comparator.comparing((Said said) -> said.start().exam() == exam)
                                .thenComparing(Said::at))
                .collect(Collectors.toMap(Said::skill, Said::start, (before, after) -> after));
    }

    @Override
    @Transactional
    public void report(UUID actorId, ReportScoresRequest request) {
        var today = LocalDate.now(identity.timeZone(actorId));
        boolean once =
                request.scores().stream().map(ReportScoresRequest.Score::skill).distinct().count()
                        == request.scores().size();
        if (!once
                || !ProgressPolicy.recent(request.takenOn(), today)
                || !request.scores().stream()
                        .allMatch(one -> ProgressPolicy.allows(request.exam(), one.score())))
            throw new ApiException(CommonError.INVALID_REQUEST, null);
        limiter.check(REPORT_LIMIT, actorId);
        var now = Instant.now().truncatedTo(ChronoUnit.MICROS);
        reported.saveAll(
                request.scores().stream()
                        .map(one -> {
                            var row = new ReportedScore();
                            row.setUserId(actorId);
                            row.setExamCode(request.exam());
                            row.setSkill(one.skill());
                            row.setScore(one.score());
                            row.setTakenOn(request.takenOn());
                            row.setReportedAt(now);
                            return row;
                        })
                        .toList());
    }

    /** By skill, in the order the attempts were submitted. */
    private static Map<Skill, List<Part>> parts(
            List<AttemptAnalysis> attempts, List<QuestionSignal> signals, Set<UUID> placed) {
        var byAttempt =
                signals.stream().collect(Collectors.groupingBy(QuestionSignal::getAttemptId));
        record Seen(UUID testId, String partCode) {}
        Set<Seen> seen = new HashSet<>();
        Map<Skill, List<Part>> parts = new EnumMap<>(Skill.class);
        for (var attempt : attempts)
            byAttempt.getOrDefault(attempt.getAttemptId(), List.of()).stream()
                    .collect(Collectors.groupingBy(QuestionSignal::getPartCode))
                    .forEach((code, marks) -> {
                        // Whoever was placed with a test knows its answers from then on.
                        boolean first = seen.add(new Seen(attempt.getTestId(), code));
                        if (placed.contains(attempt.getAttemptId())) return;
                        parts.computeIfAbsent(marks.getFirst().getSkill(), key -> new ArrayList<>())
                                .add(new Part(attempt.getAttemptId(), code, first, marks));
                    });
        return parts;
    }

    private static ProgressResponse.SkillProgress skill(
            Skill skill, List<SkillProgress> rows, List<Part> parts, BigDecimal goal, Start start) {
        var points =
                rows.stream()
                        .filter(row -> row.getScaledScore() != null)
                        .map(row ->
                                new Point(
                                        row.getAttemptId(),
                                        row.getRecordedAt(),
                                        row.getScaledScore(),
                                        row.getSureRatio()))
                        .toList();
        // Whoever saw a part before already knew its answers.
        var repeated =
                parts.stream()
                        .filter(part -> !part.first())
                        .map(Part::attemptId)
                        .collect(Collectors.toSet());
        boolean judged = skill == Skill.LISTENING || skill == Skill.READING;
        return new ProgressResponse.SkillProgress(
                skill,
                points,
                judged ? sureRatio(rows, parts) : null,
                judged && !parts.isEmpty() ? weak(parts) : null,
                goal == null
                        ? null
                        : ProgressPolicy.readiness(
                                points.stream()
                                        .filter(point -> !repeated.contains(point.attemptId()))
                                        .toList(),
                                goal,
                                judged),
                start);
    }

    private static BigDecimal sureRatio(List<SkillProgress> rows, List<Part> parts) {
        var recent =
                rows.reversed().stream()
                        .limit(ProgressPolicy.RECENT)
                        .map(SkillProgress::getAttemptId)
                        .collect(Collectors.toSet());
        var known =
                parts.stream()
                        .filter(part -> recent.contains(part.attemptId()))
                        .flatMap(part -> part.marks().stream())
                        .map(QuestionSignal::getConfidence)
                        .filter(Objects::nonNull)
                        .toList();
        if (known.isEmpty()) return null;
        return ProgressPolicy.ratio(
                known.stream().filter(c -> c == Confidence.SURE).count(), known.size());
    }

    private static ProgressResponse.Weak weak(List<Part> parts) {
        var fresh = parts.stream().filter(Part::first).toList();
        // None if the only test they practised is the one that placed them.
        if (fresh.isEmpty()) return null;
        return ProgressPolicy.weak(
                fresh.stream().collect(Collectors.groupingBy(Part::code)).entrySet().stream()
                        .map(entry -> marks(entry.getKey(), entry.getValue()))
                        .toList());
    }

    private static PartMarks marks(String code, List<Part> parts) {
        var recent = parts.reversed().stream().limit(ProgressPolicy.RECENT).toList();
        var questions = recent.stream().flatMap(part -> part.marks().stream()).toList();
        return new PartMarks(
                code,
                recent.size(),
                (int) questions.stream().filter(QuestionSignal::getCorrect).count(),
                questions.size());
    }
}
