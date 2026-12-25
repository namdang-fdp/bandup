package com.bandup.modules.analytics.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.modules.analytics.dto.request.ReadProgressRequest;
import com.bandup.modules.analytics.dto.response.ProgressResponse;
import com.bandup.modules.analytics.dto.response.ProgressResponse.Point;
import com.bandup.modules.analytics.entity.AttemptAnalysis;
import com.bandup.modules.analytics.entity.QuestionSignal;
import com.bandup.modules.analytics.entity.SkillProgress;
import com.bandup.modules.analytics.enumType.Confidence;
import com.bandup.modules.analytics.enumType.Skill;
import com.bandup.modules.analytics.policy.ProgressPolicy;
import com.bandup.modules.analytics.policy.ProgressPolicy.PartMarks;
import com.bandup.modules.analytics.repository.AttemptAnalysisRepository;
import com.bandup.modules.analytics.repository.QuestionSignalRepository;
import com.bandup.modules.analytics.repository.SkillProgressRepository;
import com.bandup.modules.analytics.service.ProgressService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.EnumMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ProgressServiceImpl implements ProgressService {
    AttemptAnalysisRepository analyses;
    QuestionSignalRepository signals;
    SkillProgressRepository progress;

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
        var exams = all.stream().map(AttemptAnalysis::getExamCode).distinct().sorted().toList();
        var mine = all.stream().filter(one -> one.getExamCode() == request.exam()).toList();
        var parts = parts(mine, signals.findByUserId(actorId));
        var rows =
                progress.findByUserIdOrderByRecordedAtAscAttemptIdAsc(actorId).stream()
                        .filter(row -> row.getExamCode() == request.exam())
                        .collect(Collectors.groupingBy(SkillProgress::getSkill));
        var skills =
                Arrays.stream(Skill.values())
                        .filter(rows::containsKey)
                        .map(skill ->
                                skill(
                                        skill,
                                        rows.get(skill),
                                        parts.getOrDefault(skill, List.of()),
                                        goal))
                        .toList();
        return new ProgressResponse(request.exam(), exams, skills);
    }

    /** By skill, in the order the attempts were submitted. */
    private static Map<Skill, List<Part>> parts(
            List<AttemptAnalysis> attempts, List<QuestionSignal> signals) {
        var byAttempt =
                signals.stream().collect(Collectors.groupingBy(QuestionSignal::getAttemptId));
        record Seen(UUID testId, String partCode) {}
        Set<Seen> seen = new HashSet<>();
        Map<Skill, List<Part>> parts = new EnumMap<>(Skill.class);
        for (var attempt : attempts)
            byAttempt.getOrDefault(attempt.getAttemptId(), List.of()).stream()
                    .collect(Collectors.groupingBy(QuestionSignal::getPartCode))
                    .forEach((code, marks) ->
                            parts.computeIfAbsent(
                                            marks.getFirst().getSkill(), key -> new ArrayList<>())
                                    .add(
                                            new Part(
                                                    attempt.getAttemptId(),
                                                    code,
                                                    seen.add(new Seen(attempt.getTestId(), code)),
                                                    marks)));
        return parts;
    }

    private static ProgressResponse.SkillProgress skill(
            Skill skill, List<SkillProgress> rows, List<Part> parts, BigDecimal goal) {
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
                judged ? weak(parts) : null,
                goal == null
                        ? null
                        : ProgressPolicy.readiness(
                                points.stream()
                                        .filter(point -> !repeated.contains(point.attemptId()))
                                        .toList(),
                                goal,
                                judged));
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
        // The first time anyone takes any part is new, so there is always one.
        return ProgressPolicy.weak(
                parts.stream()
                        .filter(Part::first)
                        .collect(Collectors.groupingBy(Part::code))
                        .entrySet()
                        .stream()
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
