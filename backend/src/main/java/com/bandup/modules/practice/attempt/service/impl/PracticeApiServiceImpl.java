package com.bandup.modules.practice.attempt.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.modules.content.api.ContentApi;
import com.bandup.modules.content.api.ExamWatch;
import com.bandup.modules.practice.api.PracticeApi;
import com.bandup.modules.practice.api.dto.AttemptReport;
import com.bandup.modules.practice.api.dto.LatestPart;
import com.bandup.modules.practice.api.dto.SpeakingTurn;
import com.bandup.modules.practice.api.dto.SubmittedAttempt;
import com.bandup.modules.practice.attempt.entity.Attempt;
import com.bandup.modules.practice.attempt.entity.AttemptSection;
import com.bandup.modules.practice.attempt.entity.MarkContent;
import com.bandup.modules.practice.attempt.entity.SectionMarks;
import com.bandup.modules.practice.attempt.mapper.AttemptMapper;
import com.bandup.modules.practice.attempt.repository.AttemptRepository;
import com.bandup.modules.practice.attempt.repository.SectionMarksRepository;
import com.bandup.modules.practice.attempt.service.AttemptService;
import com.bandup.modules.practice.enumType.Skill;
import com.bandup.modules.practice.policy.PassagePolicy;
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
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class PracticeApiServiceImpl implements PracticeApi {
    AttemptRepository attempts;
    SectionMarksRepository marks;
    AttemptService service;
    ContentApi content;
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
    public Optional<SubmittedAttempt> submitted(UUID attemptId) {
        return attempts.findById(attemptId)
                .filter(attempt -> attempt.getSubmittedAt() != null)
                .map(this::toSubmitted);
    }

    @Override
    @Transactional(readOnly = true)
    public SubmittedAttempt submitted(UUID userId, UUID attemptId) {
        return toSubmitted(service.submitted(userId, attemptId));
    }

    @Override
    public List<LatestPart> latestParts(UUID userId) {
        return service.latestParts(userId);
    }

    private SubmittedAttempt toSubmitted(Attempt attempt) {
        var sections = attempt.getSections();
        var saved =
                marks
                        .findByAttemptSectionIdIn(
                                sections.stream().map(AttemptSection::getId).toList())
                        .stream()
                        .collect(
                                Collectors.toMap(
                                        SectionMarks::getAttemptSectionId,
                                        SectionMarks::getContent));
        // The test may have gone with the account of whoever made it.
        Map<UUID, String> passages = new HashMap<>();
        if (content.exists(attempt.getTestId()))
            content.key(attempt.getTestId())
                    .sections()
                    .forEach(section -> passages.put(section.id(), section.passage()));
        return new SubmittedAttempt(
                attempt.getId(),
                attempt.getUserId(),
                attempt.getTestId(),
                attempt.getSubmittedAt(),
                sections.stream()
                        .map(section ->
                                toPart(
                                        section,
                                        passages.get(section.getSectionId()),
                                        saved.getOrDefault(section.getId(), MarkContent.EMPTY)))
                        .toList());
    }

    private static SubmittedAttempt.Part toPart(
            AttemptSection section, String passage, MarkContent own) {
        boolean read = section.getSkill() == Skill.READING && passage != null;
        return new SubmittedAttempt.Part(
                section.getPartCode(),
                read ? PassagePolicy.read(passage).text() : null,
                own.words().stream()
                        .map(word ->
                                new SubmittedAttempt.Word(
                                        word.text(), word.sentence(), word.start()))
                        .toList(),
                own.highlights().size(),
                (int) own.highlights().stream().filter(one -> !one.note().isBlank()).count());
    }

    @Override
    @Transactional(readOnly = true)
    public List<UUID> submittedAttempts(UUID after, int limit) {
        return attempts.findSubmittedIds(after, Limit.of(limit));
    }
}
