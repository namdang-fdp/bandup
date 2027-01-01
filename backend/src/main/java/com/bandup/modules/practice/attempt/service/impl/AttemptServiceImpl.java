package com.bandup.modules.practice.attempt.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.modules.content.api.ContentApi;
import com.bandup.modules.content.api.dto.TestKey;
import com.bandup.modules.content.api.dto.TestOutline;
import com.bandup.modules.practice.api.dto.LatestPart;
import com.bandup.modules.practice.attempt.dto.request.FlagTestRequest;
import com.bandup.modules.practice.attempt.dto.request.ListAttemptsRequest;
import com.bandup.modules.practice.attempt.dto.request.SaveAnswersRequest;
import com.bandup.modules.practice.attempt.dto.request.StartAttemptRequest;
import com.bandup.modules.practice.attempt.dto.response.AttemptFlagResponse;
import com.bandup.modules.practice.attempt.dto.response.AttemptPaperResponse;
import com.bandup.modules.practice.attempt.dto.response.AttemptPartResponse;
import com.bandup.modules.practice.attempt.dto.response.AttemptResponse;
import com.bandup.modules.practice.attempt.dto.response.AttemptResultResponse;
import com.bandup.modules.practice.attempt.dto.response.AttemptSummaryResponse;
import com.bandup.modules.practice.attempt.entity.Answer;
import com.bandup.modules.practice.attempt.entity.AnswerContent;
import com.bandup.modules.practice.attempt.entity.Attempt;
import com.bandup.modules.practice.attempt.entity.AttemptSection;
import com.bandup.modules.practice.attempt.entity.TakenPart;
import com.bandup.modules.practice.attempt.enumType.AttemptMode;
import com.bandup.modules.practice.attempt.enumType.AttemptStatus;
import com.bandup.modules.practice.attempt.enumType.FlagReason;
import com.bandup.modules.practice.attempt.enumType.SectionStatus;
import com.bandup.modules.practice.attempt.exception.AttemptError;
import com.bandup.modules.practice.attempt.mapper.AttemptMapper;
import com.bandup.modules.practice.attempt.policy.EvidencePolicy;
import com.bandup.modules.practice.attempt.repository.AttemptRepository;
import com.bandup.modules.practice.attempt.service.AttemptService;
import com.bandup.modules.practice.enumType.ExamCode;
import com.bandup.modules.practice.enumType.Skill;
import com.bandup.modules.practice.event.AttemptSubmittedEvent;
import com.bandup.modules.practice.exception.PracticeError;
import com.bandup.modules.practice.policy.PassagePolicy;
import com.bandup.modules.practice.policy.PassagePolicy.Passage;
import com.bandup.modules.practice.policy.PassagePolicy.Span;
import com.bandup.modules.practice.scoring.dto.response.GradingResponse;
import com.bandup.modules.practice.scoring.dto.response.ScoreResponse;
import com.bandup.modules.practice.scoring.entity.AnswerMark;
import com.bandup.modules.practice.scoring.entity.WritingGrade;
import com.bandup.modules.practice.scoring.enumType.GradingRefusal;
import com.bandup.modules.practice.scoring.service.GradingService;
import com.bandup.modules.practice.scoring.service.ScoringService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AttemptServiceImpl implements AttemptService {
    private static final RateLimit START_LIMIT = new RateLimit("practice-start", 20, 100);
    private static final RateLimit FLAG_LIMIT = new RateLimit("practice-flag", 10, 50);

    /** The browser saves once more when the clock runs out; a slow network may delay that. */
    private static final Duration GRACE = Duration.ofSeconds(30);

    AttemptRepository attempts;
    ScoringService scoring;
    GradingService gradings;
    ContentApi content;
    AttemptMapper mapper;
    RateLimiter limiter;
    ApplicationEventPublisher events;

    @Override
    @Transactional
    public AttemptResponse start(UUID actorId, StartAttemptRequest request) {
        return start(actorId, request, AttemptMode.PRACTICE);
    }

    @Override
    @Transactional
    public AttemptResponse start(UUID actorId, StartAttemptRequest request, AttemptMode mode) {
        limiter.check(START_LIMIT, actorId);
        var outline = content.outline(request.testId());
        if (!outline.open()) throw new ApiException(PracticeError.TEST_NOT_OPEN, null);
        content.checkExamSeal(actorId, outline.id());
        // In the order of the paper, whatever order the request had.
        var chosen =
                outline.sections().stream()
                        .filter(section -> request.sectionIds().contains(section.id()))
                        .toList();
        if (chosen.size() != request.sectionIds().size())
            throw new ApiException(CommonError.INVALID_REQUEST, null);
        if (chosen.stream().anyMatch(section -> skill(section) == Skill.SPEAKING))
            throw new ApiException(AttemptError.SPEAKING_NOT_AVAILABLE, null);

        var attempt = attempt(actorId, outline, chosen, mode);
        attempt.setTimeLimitSeconds(request.timeLimitSeconds());
        attempt.getSections().forEach(part -> part.setStartedAt(attempt.getStartedAt()));
        return mapper.toResponse(attempts.save(attempt));
    }

    private static Attempt attempt(
            UUID actorId, TestOutline outline, List<TestOutline.Section> chosen, AttemptMode mode) {
        var attempt = new Attempt();
        attempt.setUserId(actorId);
        attempt.setTestId(outline.id());
        attempt.setExamCode(ExamCode.valueOf(outline.examCode()));
        attempt.setMode(mode);
        attempt.setStartedAt(now());
        for (var section : chosen) {
            var part = new AttemptSection();
            part.setSectionId(section.id());
            part.setSkill(skill(section));
            part.setPartCode(section.partCode());
            section.questionIds().forEach(question -> part.addAnswer(new Answer(question)));
            attempt.addSection(part);
        }
        return attempt;
    }

    @Override
    @Transactional(readOnly = true)
    public AttemptResponse get(UUID actorId, UUID attemptId) {
        return mapper.toResponse(readable(actorId, attemptId));
    }

    @Override
    @Transactional(readOnly = true)
    public Attempt readable(UUID actorId, UUID attemptId) {
        var attempt = owned(actorId, attemptId);
        // Old choices and an old score together tell the right answers.
        if (!runningExam(attempt)) checkSeal(attempt);
        return attempt;
    }

    @Override
    @Transactional(readOnly = true)
    public AttemptPaperResponse paper(UUID actorId, UUID attemptId) {
        var attempt = owned(actorId, attemptId);
        refuseRunningExam(attempt);
        checkSeal(attempt);
        var sections =
                papers(attempt).stream()
                        .map(AttemptSection::getSectionId)
                        .collect(Collectors.toSet());
        return new AttemptPaperResponse(attemptId, content.paper(attempt.getTestId(), sections));
    }

    @Override
    @Transactional
    public AttemptResponse save(UUID actorId, UUID attemptId, SaveAnswersRequest request) {
        var attempt = lockOpen(actorId, attemptId);
        write(attempt.getSections().stream(), request.answers(), now());
        return mapper.toResponse(attempt);
    }

    @Override
    @Transactional
    public Attempt lockOpen(UUID actorId, UUID attemptId) {
        var attempt = open(actorId, attemptId);
        var deadline = attempt.getDeadlineAt();
        if (deadline != null && now().isAfter(deadline.plus(GRACE)))
            throw new ApiException(AttemptError.ATTEMPT_EXPIRED, null);
        return attempt;
    }

    private static void write(
            Stream<AttemptSection> sections,
            List<SaveAnswersRequest.AnswerItem> items,
            Instant now) {
        var answers =
                sections.flatMap(section -> section.getAnswers().stream())
                        .collect(Collectors.toMap(Answer::getQuestionId, Function.identity()));
        for (var item : items) {
            var answer = answers.get(item.questionId());
            if (answer == null) throw new ApiException(CommonError.INVALID_REQUEST, null);
            boolean cleared =
                    item.choices().isEmpty() && (item.text() == null || item.text().isBlank());
            answer.setResponse(cleared ? null : new AnswerContent(item.choices(), item.text()));
            answer.setAnsweredAt(cleared ? null : now);
            answer.setMarkedForReview(item.markedForReview());
        }
    }

    @Override
    @Transactional
    public AttemptResultResponse submit(UUID actorId, UUID attemptId) {
        var attempt = locked(actorId, attemptId);
        refuseRunningExam(attempt);
        checkSeal(attempt);
        if (attempt.getStatus() == AttemptStatus.ABANDONED)
            throw new ApiException(AttemptError.ATTEMPT_CLOSED, null);
        if (attempt.getSubmittedAt() != null && !content.exists(attempt.getTestId()))
            return removed(attempt);
        var key = content.key(attempt.getTestId());
        if (attempt.getStatus() == AttemptStatus.IN_PROGRESS) {
            var now = now();
            var deadline = attempt.getDeadlineAt();
            // Nothing was saved after the deadline, so a late click still counts as on time.
            close(attempt, key, deadline != null && now.isAfter(deadline) ? deadline : now);
        }
        return toResult(attempt, key);
    }

    private void close(Attempt attempt, TestKey key, Instant submittedAt) {
        var marks =
                scoring.grade(attempt, content.outline(attempt.getTestId()), key).stream()
                        .collect(Collectors.toMap(AnswerMark::questionId, Function.identity()));
        for (var section : papers(attempt)) {
            section.setStatus(SectionStatus.SUBMITTED);
            // The skills of a mock exam end one after the other.
            if (section.getSubmittedAt() == null) section.setSubmittedAt(submittedAt);
            for (var answer : section.getAnswers()) {
                var mark = marks.get(answer.getQuestionId());
                if (mark == null) continue;
                answer.setCorrect(mark.correct());
                answer.setPointsAwarded(mark.points());
            }
        }
        boolean written =
                attempt.getSections().stream().anyMatch(s -> s.getSkill() == Skill.WRITING);
        attempt.setStatus(written ? AttemptStatus.SUBMITTED : AttemptStatus.GRADED);
        attempt.setSubmittedAt(submittedAt);
        if (!written) attempt.setGradedAt(now());
        events.publishEvent(
                new AttemptSubmittedEvent(
                        attempt.getId(),
                        attempt.getUserId(),
                        attempt.getExamCode().name(),
                        attempt.getMode().name(),
                        submittedAt));
    }

    @Override
    @Transactional(readOnly = true)
    public AttemptResultResponse result(UUID actorId, UUID attemptId) {
        var attempt = submitted(actorId, attemptId);
        return content.exists(attempt.getTestId())
                ? toResult(attempt, content.key(attempt.getTestId()))
                : removed(attempt);
    }

    @Override
    @Transactional(readOnly = true)
    public Attempt submitted(UUID actorId, UUID attemptId) {
        var attempt = owned(actorId, attemptId);
        if (attempt.getSubmittedAt() == null)
            throw new ApiException(AttemptError.ATTEMPT_NOT_SUBMITTED, null);
        checkSeal(attempt);
        return attempt;
    }

    @Override
    @Transactional
    public GradingResponse requestGrading(UUID actorId, UUID attemptId, UUID questionId) {
        var attempt = locked(actorId, attemptId);
        if (attempt.getSubmittedAt() == null)
            throw new ApiException(AttemptError.ATTEMPT_NOT_SUBMITTED, null);
        checkSeal(attempt);
        return gradings.request(attempt, questionId);
    }

    @Override
    @Transactional
    public AttemptFlagResponse flag(UUID actorId, UUID attemptId, FlagTestRequest request) {
        var attempt = owned(actorId, attemptId);
        var questionId = request.questionId();
        if (questionId != null
                && attempt.getSections().stream()
                        .flatMap(section -> section.getAnswers().stream())
                        .noneMatch(answer -> answer.getQuestionId().equals(questionId)))
            throw new ApiException(CommonError.INVALID_REQUEST, null);
        if (request.reason() == FlagReason.WRONG_ANSWER && attempt.getSubmittedAt() == null)
            throw new ApiException(AttemptError.ATTEMPT_NOT_SUBMITTED, null);
        limiter.check(FLAG_LIMIT, actorId);
        return mapper.toResponse(
                content.flag(
                        attempt.getTestId(),
                        questionId,
                        actorId,
                        request.reason().name(),
                        request.note()));
    }

    @Override
    @Transactional
    public void finishGrading(UUID attemptId, UUID gradingId, String model, WritingGrade grade) {
        // Two essays may finish together: only one of them can be the last.
        var attempt = attempts.findLockedById(attemptId).orElseThrow();
        if (!gradings.succeed(attempt, gradingId, model, grade)) return;
        attempt.setStatus(AttemptStatus.GRADED);
        attempt.setGradedAt(now());
    }

    /** The test went with the account of whoever made it. What the learner did is still theirs. */
    private AttemptResultResponse removed(Attempt attempt) {
        return new AttemptResultResponse(
                attempt.getId(),
                attempt.getTestId(),
                attempt.getExamCode(),
                attempt.getStatus(),
                attempt.getSubmittedAt(),
                true,
                scoring.scores(attempt.getId()),
                List.of(),
                List.of(),
                papers(attempt).stream().map(this::removed).toList());
    }

    private AttemptResultResponse.Section removed(AttemptSection section) {
        var questions = section.getAnswers().stream().map(AttemptServiceImpl::removed).toList();
        return new AttemptResultResponse.Section(
                section.getSectionId(),
                section.getSkill(),
                section.getPartCode(),
                null,
                List.of(new AttemptResultResponse.Group(section.getSectionId(), null, questions)));
    }

    private static AttemptResultResponse.Question removed(Answer answer) {
        var given = answer.getResponse();
        return new AttemptResultResponse.Question(
                answer.getQuestionId(),
                given == null ? List.of() : given.choices(),
                given == null ? null : given.text(),
                answer.getCorrect(),
                answer.getPointsAwarded(),
                null,
                List.of(),
                null,
                null,
                List.of(),
                null,
                null);
    }

    private AttemptResultResponse toResult(Attempt attempt, TestKey key) {
        var keys =
                key.sections().stream()
                        .collect(Collectors.toMap(TestKey.Section::id, Function.identity()));
        var scores = scoring.scores(attempt.getId());
        // The score of a part alone does not finish its skill.
        var graded =
                scores.stream()
                        .filter(score -> score.sectionId() == null)
                        .map(ScoreResponse::skill)
                        .collect(Collectors.toSet());
        var essays = gradings.latest(attempt);
        var refusals = gradings.refusals(attempt);
        var ungraded =
                papers(attempt).stream()
                        .map(AttemptSection::getSkill)
                        .distinct()
                        .filter(skill -> !graded.contains(skill))
                        .toList();
        var sections =
                papers(attempt).stream()
                        .map(section ->
                                toResult(
                                        section,
                                        keys.get(section.getSectionId()),
                                        essays,
                                        refusals))
                        .toList();
        return mapper.toResult(attempt, scores, previous(attempt, scores), ungraded, sections);
    }

    private AttemptResultResponse.Section toResult(
            AttemptSection section,
            TestKey.Section key,
            Map<UUID, GradingResponse> essays,
            Map<UUID, GradingRefusal> refusals) {
        var answers =
                section.getAnswers().stream()
                        .collect(Collectors.toMap(Answer::getQuestionId, Function.identity()));
        // Where the answers are. Nothing before this point may show it.
        var passage = key.passage() == null ? null : PassagePolicy.read(key.passage());
        var groups =
                key.groups().stream()
                        .map(group ->
                                new AttemptResultResponse.Group(
                                        group.id(),
                                        group.transcript(),
                                        group.questions().stream()
                                                .map(question ->
                                                        mapper.toResult(
                                                                question,
                                                                answers.get(question.id()),
                                                                evidence(passage, question),
                                                                essays.get(question.id()),
                                                                refusals.get(question.id())))
                                                .toList()))
                        .toList();
        return new AttemptResultResponse.Section(
                section.getSectionId(),
                section.getSkill(),
                section.getPartCode(),
                key.transcript(),
                groups);
    }

    private static List<Span> evidence(Passage passage, TestKey.Question question) {
        return passage == null
                ? List.of()
                : EvidencePolicy.find(passage, question.explanationVi(), question.explanationEn());
    }

    @Override
    @Transactional(readOnly = true)
    public Page<AttemptSummaryResponse> list(UUID actorId, ListAttemptsRequest request) {
        var found =
                attempts.findMine(
                        actorId,
                        request.status(),
                        request.testId(),
                        request.skill(),
                        request.mode(),
                        PageRequest.of(request.page(), request.size()));
        var titles = content.titles(found.map(Attempt::getTestId).toSet());
        var scores = scoring.skillScores(found.map(Attempt::getId).toList());
        return found.map(attempt ->
                mapper.toSummary(
                        attempt,
                        titles.get(attempt.getTestId()),
                        scores.getOrDefault(attempt.getId(), List.of())));
    }

    @Override
    @Transactional(readOnly = true)
    public List<AttemptPartResponse> takenParts(UUID actorId) {
        return latestParts(actorId).stream()
                .filter(part -> part.openTestId() != null)
                .map(mapper::toResponse)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<LatestPart> latestParts(UUID actorId) {
        var taken = attempts.findTakenParts(actorId);
        var begun = attempts.findOpenParts(actorId);
        var open =
                content.publishedVersions(
                        Stream.concat(taken.stream(), begun.stream())
                                .map(TakenPart::testId)
                                .collect(Collectors.toSet()));
        // shortcut: one question per test; hardly any learner has done more than a few dozen.
        var sealed =
                taken.stream()
                        .map(part -> open.getOrDefault(part.testId(), part.testId()))
                        .distinct()
                        .filter(testId -> content.underExam(actorId, testId))
                        .collect(Collectors.toSet());
        var again =
                begun.stream()
                        .map(part -> open.get(part.testId()) + part.partCode())
                        .collect(Collectors.toSet());
        var seen = new HashSet<String>();
        var latest = new ArrayList<TakenPart>();
        for (var part : taken) {
            var testId = open.getOrDefault(part.testId(), part.testId());
            if (!sealed.contains(testId) && seen.add(testId + part.partCode())) latest.add(part);
        }
        var scores =
                scoring.partScores(
                        latest.stream().map(TakenPart::attemptId).collect(Collectors.toSet()));
        return latest.stream()
                .map(part -> {
                    var score = score(scores.get(part.attemptId()), part.sectionId());
                    var openTestId = open.get(part.testId());
                    return new LatestPart(
                            part.attemptId(),
                            part.testId(),
                            openTestId,
                            part.partCode(),
                            score.map(ScoreResponse::rawScore).orElse(null),
                            score.map(ScoreResponse::maxScore).orElse(null),
                            part.submittedAt(),
                            openTestId != null && again.contains(openTestId + part.partCode()));
                })
                .toList();
    }

    private static Optional<ScoreResponse> score(List<ScoreResponse> scores, UUID sectionId) {
        return scores == null
                ? Optional.empty()
                : scores.stream().filter(one -> sectionId.equals(one.sectionId())).findFirst();
    }

    /** What the learner had in these parts the time before, where the two can be compared. */
    private List<AttemptResultResponse.Previous> previous(
            Attempt attempt, List<ScoreResponse> now) {
        var before =
                attempts
                        .findTakenBefore(
                                attempt.getUserId(),
                                content.versions(attempt.getTestId()),
                                attempt.getSubmittedAt())
                        .stream()
                        .filter(part -> !part.attemptId().equals(attempt.getId()))
                        .collect(
                                Collectors.toMap(
                                        TakenPart::partCode,
                                        Function.identity(),
                                        (latest, older) -> latest));
        if (before.isEmpty()) return List.of();
        var scores =
                scoring.partScores(
                        before.values().stream()
                                .map(TakenPart::attemptId)
                                .collect(Collectors.toSet()));
        List<AttemptResultResponse.Previous> previous = new ArrayList<>();
        for (var section : papers(attempt)) {
            var part = before.get(section.getPartCode());
            if (part == null) continue;
            var then = score(scores.get(part.attemptId()), part.sectionId());
            var here = score(now, section.getSectionId());
            if (then.isEmpty()
                    || here.isEmpty()
                    || then.get().maxScore().compareTo(here.get().maxScore()) != 0) continue;
            previous.add(
                    new AttemptResultResponse.Previous(
                            section.getSectionId(), then.get().rawScore(), part.submittedAt()));
        }
        return previous;
    }

    @Override
    @Transactional
    public void abandon(UUID actorId, UUID attemptId) {
        open(actorId, attemptId).setStatus(AttemptStatus.ABANDONED);
    }

    @Override
    @Transactional
    public void abandonOn(Collection<UUID> testIds) {
        attempts.findLockedByTestIdInAndStatus(testIds, AttemptStatus.IN_PROGRESS)
                .forEach(attempt -> attempt.setStatus(AttemptStatus.ABANDONED));
    }

    @Override
    @Transactional(readOnly = true)
    public boolean took(UUID actorId, Collection<UUID> testIds, Instant then) {
        return attempts.existsByUserIdAndTestIdInAndSubmittedAtBefore(actorId, testIds, then);
    }

    @Override
    @Transactional
    public Attempt startExam(UUID actorId, UUID testId) {
        var outline = content.outline(testId);
        var attempt = attempt(actorId, outline, outline.sections(), AttemptMode.MOCK_EXAM);
        attempt.getSections().forEach(part -> part.setStatus(SectionStatus.NOT_STARTED));
        // Right now, so that a second running exam fails here and not at the end.
        return attempts.saveAndFlush(attempt);
    }

    @Override
    @Transactional
    public Attempt lockExam(UUID actorId, UUID attemptId) {
        return exam(attempts.findLockedByIdAndUserId(attemptId, actorId));
    }

    @Override
    @Transactional
    public Attempt lockExam(UUID attemptId) {
        return exam(attempts.findLockedById(attemptId));
    }

    private static Attempt exam(Optional<Attempt> found) {
        return found.filter(attempt -> attempt.getMode() == AttemptMode.MOCK_EXAM)
                .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
    }

    @Override
    @Transactional(readOnly = true)
    public List<AttemptResponse.Section> saved(Attempt attempt, Skill skill) {
        return attempt.getSections().stream()
                .filter(section -> section.getSkill() == skill)
                .map(mapper::toResponse)
                .toList();
    }

    @Override
    @Transactional
    public void write(Attempt attempt, Skill skill, List<SaveAnswersRequest.AnswerItem> answers) {
        write(attempt.getSections().stream().filter(s -> s.getSkill() == skill), answers, now());
    }

    @Override
    @Transactional
    public void finish(Attempt attempt, Instant submittedAt) {
        if (attempt.getStatus() != AttemptStatus.IN_PROGRESS) return;
        close(attempt, content.key(attempt.getTestId()), submittedAt);
        if (!gradings.gradeUnwritten(attempt)) return;
        attempt.setStatus(AttemptStatus.GRADED);
        attempt.setGradedAt(now());
    }

    /** Everything but the talk with an examiner, which has its own place in a mock exam. */
    private static List<AttemptSection> papers(Attempt attempt) {
        return attempt.getSections().stream()
                .filter(section -> section.getSkill() != Skill.SPEAKING)
                .toList();
    }

    private static boolean runningExam(Attempt attempt) {
        return attempt.getMode() == AttemptMode.MOCK_EXAM
                && attempt.getStatus() == AttemptStatus.IN_PROGRESS;
    }

    private static void refuseRunningExam(Attempt attempt) {
        if (runningExam(attempt)) throw new ApiException(AttemptError.EXAM_RUNNING, null);
    }

    /** What the learner did with this test before must not help in the exam that runs now. */
    private void checkSeal(Attempt attempt) {
        content.checkExamSeal(attempt.getUserId(), attempt.getTestId());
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
        refuseRunningExam(attempt);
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
