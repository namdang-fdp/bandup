package com.bandup.modules.practice.scoring.service.impl;

import com.bandup.modules.content.api.dto.TestKey;
import com.bandup.modules.content.api.dto.TestOutline;
import com.bandup.modules.practice.attempt.entity.Answer;
import com.bandup.modules.practice.attempt.entity.AnswerContent;
import com.bandup.modules.practice.attempt.entity.Attempt;
import com.bandup.modules.practice.attempt.entity.AttemptSection;
import com.bandup.modules.practice.attempt.enumType.AttemptMode;
import com.bandup.modules.practice.enumType.Skill;
import com.bandup.modules.practice.scoring.dto.response.OverallScoreResponse;
import com.bandup.modules.practice.scoring.dto.response.ScoreResponse;
import com.bandup.modules.practice.scoring.entity.AnswerMark;
import com.bandup.modules.practice.scoring.entity.ScoreResult;
import com.bandup.modules.practice.scoring.mapper.ScoreMapper;
import com.bandup.modules.practice.scoring.policy.AnswerMatchPolicy;
import com.bandup.modules.practice.scoring.policy.ScoringPolicy;
import com.bandup.modules.practice.scoring.repository.ScoreResultRepository;
import com.bandup.modules.practice.scoring.service.ScoringService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ScoringServiceImpl implements ScoringService {
    private static final AnswerContent BLANK = new AnswerContent(List.of(), null);

    /** The formula of VSTEP on a short paper, which says less than a whole one (ADR-004). */
    private static final String PLACEMENT_POLICY = "VSTEP_PLACEMENT_V1";

    ScoreResultRepository scores;
    List<ScoringPolicy> policies;
    ScoreMapper mapper;

    @Override
    @Transactional
    public List<AnswerMark> grade(Attempt attempt, TestOutline outline, TestKey key) {
        var policy = ScoringPolicy.of(policies, attempt.getExamCode());
        var keys =
                key.sections().stream()
                        .collect(Collectors.toMap(TestKey.Section::id, Function.identity()));
        List<AnswerMark> marks = new ArrayList<>();
        for (Skill skill : List.of(Skill.LISTENING, Skill.READING)) {
            var parts = attempt.getSections().stream().filter(p -> p.getSkill() == skill).toList();
            if (parts.isEmpty()) continue;
            var raw = BigDecimal.ZERO;
            var max = BigDecimal.ZERO;
            for (var part : parts) {
                var questions = questions(keys.get(part.getSectionId()));
                var earned = marks(part, questions);
                marks.addAll(earned);
                var partRaw = sum(earned.stream().map(AnswerMark::points).toList());
                var partMax = sum(questions.stream().map(TestKey.Question::points).toList());
                scores.save(score(attempt, part, skill, policy, partRaw, partMax));
                raw = raw.add(partRaw);
                max = max.add(partMax);
            }
            var whole = score(attempt, null, skill, policy, raw, max);
            if (attempt.getMode() == AttemptMode.PLACEMENT) {
                whole.setScoringPolicy(PLACEMENT_POLICY);
                scale(whole, policy);
            } else if (complete(outline, skill, parts.size())) scale(whole, policy);
            scores.save(whole);
        }
        return marks;
    }

    @Override
    @Transactional
    public void gradeWritingPart(Attempt attempt, AttemptSection part, List<BigDecimal> criteria) {
        var policy = ScoringPolicy.of(policies, attempt.getExamCode());
        var raw = policy.writing(Map.of(part.getPartCode(), criteria));
        scores.save(score(attempt, part, Skill.WRITING, policy, raw, policy.getWritingMax()));
    }

    @Override
    @Transactional
    public void gradeWriting(
            Attempt attempt, TestOutline outline, Map<String, List<BigDecimal>> criteria) {
        var policy = ScoringPolicy.of(policies, attempt.getExamCode());
        var raw = policy.writing(criteria);
        var whole = score(attempt, null, Skill.WRITING, policy, raw, policy.getWritingMax());
        if (complete(outline, Skill.WRITING, criteria.size())) {
            whole.setScaledScore(policy.scaledWriting(criteria).setScale(2));
            whole.setScale(policy.getScale());
        }
        scores.save(whole);
        complete(attempt, policy);
    }

    @Override
    @Transactional
    public void gradeSpeaking(Attempt attempt, BigDecimal mean) {
        if (wholes(attempt.getId()).stream().anyMatch(one -> one.getSkill() == Skill.SPEAKING))
            return;
        var policy = ScoringPolicy.of(policies, attempt.getExamCode());
        var max = policy.getWritingMax(); // Both skills that AI grades use the exam's own scale.
        var whole = score(attempt, null, Skill.SPEAKING, policy, mean, max);
        whole.setScaledScore(policy.overall(List.of(mean)).setScale(2));
        whole.setScale(policy.getScale());
        scores.save(whole);
        complete(attempt, policy);
    }

    /** Whichever skill is graded last completes a mock exam. The caller has locked the attempt. */
    private void complete(Attempt attempt, ScoringPolicy policy) {
        if (attempt.getMode() != AttemptMode.MOCK_EXAM) return;
        var skills =
                wholes(attempt.getId()).stream()
                        .map(ScoreResult::getScaledScore)
                        .filter(Objects::nonNull)
                        .toList();
        if (skills.size() < Skill.values().length) return;
        var overall = policy.overall(skills);
        var whole = score(attempt, null, null, policy, null, null);
        whole.setScaledScore(overall.setScale(2));
        whole.setScale(policy.getScale());
        whole.setLevel(policy.level(overall));
        scores.save(whole);
    }

    private List<ScoreResult> wholes(UUID attemptId) {
        return scores.findByAttemptIdInAndSectionIsNullAndSkillIsNotNullOrderById(
                List.of(attemptId));
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<OverallScoreResponse> overall(UUID attemptId) {
        return scores.findByAttemptIdAndSkillIsNull(attemptId).map(mapper::toOverall);
    }

    @Override
    @Transactional(readOnly = true)
    public List<ScoreResponse> scores(UUID attemptId) {
        return mapper.toResponses(scores.findByAttemptIdAndSkillIsNotNullOrderById(attemptId));
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, List<ScoreResponse>> skillScores(Collection<UUID> attemptIds) {
        return scores
                .findByAttemptIdInAndSectionIsNullAndSkillIsNotNullOrderById(attemptIds)
                .stream()
                .collect(
                        Collectors.groupingBy(
                                ScoreResult::getAttemptId,
                                Collectors.mapping(mapper::toResponse, Collectors.toList())));
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, List<ScoreResponse>> partScores(Collection<UUID> attemptIds) {
        return scores.findByAttemptIdInAndSectionIsNotNull(attemptIds).stream()
                .collect(
                        Collectors.groupingBy(
                                ScoreResult::getAttemptId,
                                Collectors.mapping(mapper::toResponse, Collectors.toList())));
    }

    private static List<TestKey.Question> questions(TestKey.Section section) {
        return section.groups().stream().flatMap(group -> group.questions().stream()).toList();
    }

    private static List<AnswerMark> marks(AttemptSection part, List<TestKey.Question> questions) {
        var answers =
                part.getAnswers().stream()
                        .collect(Collectors.toMap(Answer::getQuestionId, Function.identity()));
        return questions.stream()
                .map(question -> mark(question, answers.get(question.id()).getResponse()))
                .toList();
    }

    private static AnswerMark mark(TestKey.Question question, AnswerContent response) {
        var given = response == null ? BLANK : response;
        var points =
                AnswerMatchPolicy.points(
                        question.shape(),
                        question.answers(),
                        question.points(),
                        given.choices(),
                        given.text());
        return new AnswerMark(
                question.id(), points.compareTo(question.points()) == 0, points.setScale(2));
    }

    /** With the two decimals of the columns, so a reply equals what is read back later. */
    private static BigDecimal sum(List<BigDecimal> points) {
        return points.stream().reduce(BigDecimal.ZERO, BigDecimal::add).setScale(2);
    }

    /** Practising one part, or some parts, says nothing about the band of the skill. */
    private static boolean complete(TestOutline outline, Skill skill, int taken) {
        return !outline.kind().equals("PART")
                && taken
                        == outline.sections().stream()
                                .filter(section -> section.skill().equals(skill.name()))
                                .count();
    }

    private static void scale(ScoreResult score, ScoringPolicy policy) {
        var scaled = policy.scaled(score.getSkill(), score.getRawScore(), score.getMaxScore());
        if (scaled == null) return;
        score.setScaledScore(scaled.setScale(2));
        score.setScale(policy.getScale());
    }

    private static ScoreResult score(
            Attempt attempt,
            AttemptSection part,
            Skill skill,
            ScoringPolicy policy,
            BigDecimal raw,
            BigDecimal max) {
        var score = new ScoreResult();
        score.setAttemptId(attempt.getId());
        score.setSection(part);
        score.setSkill(skill);
        score.setScoringPolicy(policy.getCode());
        score.setRawScore(raw);
        score.setMaxScore(max);
        score.setEstimate(true);
        score.setComputedAt(Instant.now());
        return score;
    }
}
