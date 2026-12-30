package com.bandup.modules.practice.attempt.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.modules.content.api.ExamWatch;
import com.bandup.modules.practice.api.PracticeApi;
import com.bandup.modules.practice.api.dto.AttemptReport;
import com.bandup.modules.practice.api.dto.SpeakingTurn;
import com.bandup.modules.practice.attempt.mapper.AttemptMapper;
import com.bandup.modules.practice.attempt.repository.AttemptRepository;
import com.bandup.modules.practice.enumType.Skill;
import com.bandup.modules.practice.scoring.service.ScoringService;
import com.bandup.modules.practice.speaking.service.SpeakingQueueService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collection;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class PracticeApiServiceImpl implements PracticeApi {
    AttemptRepository attempts;
    ScoringService scoring;
    AttemptMapper mapper;
    ExamWatch exams;
    SpeakingQueueService queue;

    @Override
    @Transactional(readOnly = true)
    public AttemptReport attempt(UUID attemptId) {
        var attempt =
                attempts.findById(attemptId)
                        .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
        var scores = scoring.skillScores(List.of(attemptId)).getOrDefault(attemptId, List.of());
        // The talk with an examiner has no answers to look at.
        return mapper.toReport(
                attempt,
                attempt.getSections().stream()
                        .filter(section -> section.getSkill() != Skill.SPEAKING)
                        .toList(),
                scores);
    }

    @Override
    @Transactional(readOnly = true)
    public Set<String> submittedParts(UUID userId, Collection<UUID> testIds) {
        // Comments under a test talk about its answers.
        if (!Collections.disjoint(exams.running(userId), testIds)) return Set.of();
        return attempts.findSubmittedParts(userId, testIds);
    }

    @Override
    public Map<UUID, SpeakingTurn> speakingTurns(Collection<UUID> userIds) {
        return queue.turns(userIds);
    }

    @Override
    @Transactional(readOnly = true)
    public List<UUID> submittedAttempts(UUID after, int limit) {
        return attempts.findSubmittedIds(after, Limit.of(limit));
    }
}
