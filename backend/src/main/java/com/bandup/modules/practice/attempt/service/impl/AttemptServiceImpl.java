package com.bandup.modules.practice.attempt.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.modules.content.api.ContentApi;
import com.bandup.modules.content.api.dto.TestOutline;
import com.bandup.modules.practice.attempt.dto.request.SaveAnswersRequest;
import com.bandup.modules.practice.attempt.dto.request.StartAttemptRequest;
import com.bandup.modules.practice.attempt.dto.response.AttemptPaperResponse;
import com.bandup.modules.practice.attempt.dto.response.AttemptResponse;
import com.bandup.modules.practice.attempt.entity.Answer;
import com.bandup.modules.practice.attempt.entity.AnswerContent;
import com.bandup.modules.practice.attempt.entity.Attempt;
import com.bandup.modules.practice.attempt.entity.AttemptSection;
import com.bandup.modules.practice.attempt.enumType.AttemptMode;
import com.bandup.modules.practice.attempt.enumType.AttemptStatus;
import com.bandup.modules.practice.attempt.exception.AttemptError;
import com.bandup.modules.practice.attempt.mapper.AttemptMapper;
import com.bandup.modules.practice.attempt.repository.AttemptRepository;
import com.bandup.modules.practice.attempt.service.AttemptService;
import com.bandup.modules.practice.enumType.ExamCode;
import com.bandup.modules.practice.enumType.Skill;
import com.bandup.modules.practice.exception.PracticeError;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AttemptServiceImpl implements AttemptService {
    private static final RateLimit START_LIMIT = new RateLimit("practice-start", 20, 100);

    /** The browser saves once more when the clock runs out; a slow network may delay that. */
    private static final Duration GRACE = Duration.ofSeconds(30);

    AttemptRepository attempts;
    ContentApi content;
    AttemptMapper mapper;
    RateLimiter limiter;

    @Override
    @Transactional
    public AttemptResponse start(UUID actorId, StartAttemptRequest request) {
        limiter.check(START_LIMIT, actorId);
        var outline = content.outline(request.testId());
        if (!outline.open()) throw new ApiException(PracticeError.TEST_NOT_OPEN, null);
        // In the order of the paper, whatever order the request had.
        var chosen =
                outline.sections().stream()
                        .filter(section -> request.sectionIds().contains(section.id()))
                        .toList();
        if (chosen.size() != request.sectionIds().size())
            throw new ApiException(CommonError.INVALID_REQUEST, null);
        if (chosen.stream().anyMatch(section -> skill(section) == Skill.SPEAKING))
            throw new ApiException(AttemptError.SPEAKING_NOT_AVAILABLE, null);

        var attempt = new Attempt();
        attempt.setUserId(actorId);
        attempt.setTestId(outline.id());
        attempt.setExamCode(ExamCode.valueOf(outline.examCode()));
        attempt.setMode(AttemptMode.PRACTICE);
        attempt.setTimeLimitSeconds(request.timeLimitSeconds());
        attempt.setStartedAt(now());
        for (var section : chosen) {
            var part = new AttemptSection();
            part.setSectionId(section.id());
            part.setSkill(skill(section));
            part.setPartCode(section.partCode());
            part.setStartedAt(attempt.getStartedAt());
            section.questionIds().forEach(question -> part.addAnswer(new Answer(question)));
            attempt.addSection(part);
        }
        return mapper.toResponse(attempts.save(attempt));
    }

    @Override
    @Transactional(readOnly = true)
    public AttemptResponse get(UUID actorId, UUID attemptId) {
        return mapper.toResponse(owned(actorId, attemptId));
    }

    @Override
    @Transactional(readOnly = true)
    public AttemptPaperResponse paper(UUID actorId, UUID attemptId) {
        var attempt = owned(actorId, attemptId);
        var sections =
                attempt.getSections().stream()
                        .map(AttemptSection::getSectionId)
                        .collect(Collectors.toSet());
        return new AttemptPaperResponse(attemptId, content.paper(attempt.getTestId(), sections));
    }

    @Override
    @Transactional
    public AttemptResponse save(UUID actorId, UUID attemptId, SaveAnswersRequest request) {
        var attempt = open(actorId, attemptId);
        var now = now();
        var deadline = attempt.getDeadlineAt();
        if (deadline != null && now.isAfter(deadline.plus(GRACE)))
            throw new ApiException(AttemptError.ATTEMPT_EXPIRED, null);
        var answers =
                attempt.getSections().stream()
                        .flatMap(section -> section.getAnswers().stream())
                        .collect(Collectors.toMap(Answer::getQuestionId, Function.identity()));
        for (var item : request.answers()) {
            var answer = answers.get(item.questionId());
            if (answer == null) throw new ApiException(CommonError.INVALID_REQUEST, null);
            boolean cleared =
                    item.choices().isEmpty() && (item.text() == null || item.text().isBlank());
            answer.setResponse(cleared ? null : new AnswerContent(item.choices(), item.text()));
            answer.setAnsweredAt(cleared ? null : now);
            answer.setMarkedForReview(item.markedForReview());
        }
        return mapper.toResponse(attempt);
    }

    @Override
    @Transactional
    public void abandon(UUID actorId, UUID attemptId) {
        open(actorId, attemptId).setStatus(AttemptStatus.ABANDONED);
    }

    private Attempt owned(UUID actorId, UUID attemptId) {
        return attempts.findByIdAndUserId(attemptId, actorId)
                .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
    }

    /** Every write starts here: the row lock makes saving and submitting take turns. */
    private Attempt locked(UUID actorId, UUID attemptId) {
        return attempts.findLockedByIdAndUserId(attemptId, actorId)
                .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
    }

    private Attempt open(UUID actorId, UUID attemptId) {
        var attempt = locked(actorId, attemptId);
        if (attempt.getStatus() != AttemptStatus.IN_PROGRESS)
            throw new ApiException(AttemptError.ATTEMPT_CLOSED, null);
        return attempt;
    }

    private static Skill skill(TestOutline.Section section) {
        return Skill.valueOf(section.skill());
    }

    /** As precise as Postgres stores it, so a reply equals what is read back later. */
    private static Instant now() {
        return Instant.now().truncatedTo(ChronoUnit.MICROS);
    }
}
