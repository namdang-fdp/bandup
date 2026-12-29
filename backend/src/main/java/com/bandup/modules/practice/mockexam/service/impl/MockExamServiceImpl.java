package com.bandup.modules.practice.mockexam.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.modules.content.api.ContentApi;
import com.bandup.modules.content.api.dto.ExamPaper;
import com.bandup.modules.content.api.dto.TestOutline;
import com.bandup.modules.control.api.ControlApi;
import com.bandup.modules.practice.attempt.dto.request.SaveAnswersRequest;
import com.bandup.modules.practice.attempt.dto.request.SaveAnswersRequest.AnswerItem;
import com.bandup.modules.practice.attempt.entity.Attempt;
import com.bandup.modules.practice.attempt.entity.AttemptSection;
import com.bandup.modules.practice.attempt.enumType.AttemptStatus;
import com.bandup.modules.practice.attempt.enumType.SectionStatus;
import com.bandup.modules.practice.attempt.service.AttemptService;
import com.bandup.modules.practice.enumType.ExamCode;
import com.bandup.modules.practice.enumType.Skill;
import com.bandup.modules.practice.exception.PracticeError;
import com.bandup.modules.practice.mockexam.dto.request.FinishSkillRequest;
import com.bandup.modules.practice.mockexam.dto.response.MockExamAudioResponse;
import com.bandup.modules.practice.mockexam.dto.response.MockExamLobbyResponse;
import com.bandup.modules.practice.mockexam.dto.response.MockExamPaperResponse;
import com.bandup.modules.practice.mockexam.dto.response.MockExamResponse;
import com.bandup.modules.practice.mockexam.dto.response.MockExamResultResponse;
import com.bandup.modules.practice.mockexam.entity.AudioPlay;
import com.bandup.modules.practice.mockexam.entity.MockExamRun;
import com.bandup.modules.practice.mockexam.enumType.MockExamStage;
import com.bandup.modules.practice.mockexam.exception.MockExamError;
import com.bandup.modules.practice.mockexam.mapper.MockExamMapper;
import com.bandup.modules.practice.mockexam.policy.ExamClockPolicy;
import com.bandup.modules.practice.mockexam.repository.MockExamRunRepository;
import com.bandup.modules.practice.mockexam.service.ExamSpeakingService;
import com.bandup.modules.practice.mockexam.service.MockExamService;
import com.bandup.modules.practice.scoring.dto.response.ScoreResponse;
import com.bandup.modules.practice.scoring.service.ScoringService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class MockExamServiceImpl implements MockExamService {
    private static final RateLimit START_LIMIT = new RateLimit("mock-exam-start", 5, 20);

    /** An exam behind its row lock, moved to where it stands at this moment. */
    private record Exam(Attempt attempt, MockExamRun run, Instant now) {
        boolean onBreak() {
            return run.getCurrentSkill() != null && now.isBefore(run.getSectionStartedAt());
        }

        Stream<AttemptSection> sections() {
            return attempt.getSections().stream()
                    .filter(section -> section.getSkill() == run.getCurrentSkill());
        }
    }

    MockExamRunRepository runs;
    AttemptService attempts;
    ExamSpeakingService speaking;
    ScoringService scoring;
    ContentApi content;
    ControlApi control;
    MockExamMapper mapper;
    RateLimiter limiter;
    TransactionTemplate transaction;

    @Override
    @Transactional(readOnly = true)
    public MockExamLobbyResponse lobby(UUID actorId, UUID testId) {
        var outline = full(testId);
        var exam = ExamCode.valueOf(outline.examCode());
        return new MockExamLobbyResponse(
                outline.id(),
                title(outline.id()),
                exam,
                Arrays.stream(Skill.values()).map(skill -> paper(outline, exam, skill)).toList(),
                Math.toIntExact(ExamClockPolicy.BREAK.toSeconds()),
                Math.toIntExact(ExamClockPolicy.SPEAKING_WINDOW.toSeconds()),
                attempts.took(actorId, content.versions(testId), now()),
                speaking.access(actorId));
    }

    private static MockExamLobbyResponse.Paper paper(
            TestOutline outline, ExamCode exam, Skill skill) {
        var parts =
                outline.sections().stream()
                        .filter(section -> section.skill().equals(skill.name()))
                        .toList();
        return new MockExamLobbyResponse.Paper(
                skill,
                Math.toIntExact(ExamClockPolicy.time(exam, skill).toSeconds()),
                parts.size(),
                parts.stream().mapToInt(part -> part.questionIds().size()).sum());
    }

    private TestOutline full(UUID testId) {
        var outline = content.outline(testId);
        if (!outline.open()) throw new ApiException(PracticeError.TEST_NOT_OPEN, null);
        if (!outline.kind().equals("FULL"))
            throw new ApiException(MockExamError.TEST_NOT_FULL, null);
        return outline;
    }

    // Not @Transactional: a failed insert must be over before this can answer.
    @Override
    public MockExamResponse start(UUID actorId, UUID testId) {
        limiter.check(START_LIMIT, actorId);
        // Only here, so an exam under way is never lost.
        if (!control.open(ControlApi.MOCK_EXAM, actorId))
            throw new ApiException(MockExamError.FEATURE_CLOSED, null);
        full(testId);
        // One that nobody came back to may be over without the job knowing yet.
        transaction.executeWithoutResult(status -> current(actorId));
        try {
            return transaction.execute(status -> {
                var attempt = attempts.startExam(actorId, testId);
                var run = new MockExamRun();
                run.setAttemptId(attempt.getId());
                open(attempt, run, ExamClockPolicy.PAPERS.getFirst(), attempt.getStartedAt());
                return toResponse(new Exam(attempt, runs.save(run), attempt.getStartedAt()));
            });
        } catch (DataIntegrityViolationException e) {
            throw new ApiException(MockExamError.EXAM_ALREADY_RUNNING, null);
        }
    }

    @Override
    @Transactional
    public Optional<MockExamResponse> current(UUID actorId) {
        return runs.findRunning(actorId)
                .map(id -> enter(actorId, id))
                .filter(exam -> exam.attempt().getStatus() == AttemptStatus.IN_PROGRESS)
                .map(this::toResponse);
    }

    @Override
    @Transactional
    public MockExamResponse get(UUID actorId, UUID examId) {
        return toResponse(enter(actorId, examId));
    }

    @Override
    @Transactional
    public MockExamPaperResponse paper(UUID actorId, UUID examId) {
        var exam = enter(actorId, examId);
        requireOpen(exam);
        var paper = paper(exam);
        var played =
                exam.run().getAudioPlayed().stream()
                        .collect(Collectors.toMap(AudioPlay::mediaId, AudioPlay::startedAt));
        return new MockExamPaperResponse(
                examId,
                paper.paper(),
                paper.recordings().stream()
                        .map(one ->
                                new MockExamPaperResponse.Recording(
                                        one.mediaId(), one.sectionId(), played.get(one.mediaId())))
                        .toList());
    }

    private ExamPaper paper(Exam exam) {
        return content.examPaper(
                exam.attempt().getTestId(),
                exam.sections().map(AttemptSection::getSectionId).collect(Collectors.toSet()));
    }

    @Override
    @Transactional
    public MockExamAudioResponse play(UUID actorId, UUID examId, UUID mediaId) {
        var exam = enter(actorId, examId);
        requireOpen(exam);
        var recordings = paper(exam).recordings();
        var ids = recordings.stream().map(ExamPaper.Recording::mediaId).toList();
        int place = ids.indexOf(mediaId);
        if (place < 0) throw new ApiException(CommonError.NOT_FOUND, null);
        var played = exam.run().getAudioPlayed();
        // Played in order, so the number of them says which one comes next.
        if (place > played.size()) throw new ApiException(MockExamError.AUDIO_NOT_YET, null);
        if (place < played.size() - 1) throw new ApiException(MockExamError.AUDIO_PASSED, null);
        if (place == played.size()) {
            requireTime(exam);
            // A new list, because the column is written only when it changes.
            var more = new ArrayList<>(played);
            more.add(new AudioPlay(mediaId, exam.now().toEpochMilli()));
            exam.run().setAudioPlayed(List.copyOf(more));
        }
        return new MockExamAudioResponse(
                mediaId,
                recordings.get(place).url(),
                exam.run().getAudioPlayed().getLast().startedAt(),
                exam.now());
    }

    @Override
    @Transactional
    public MockExamResponse save(UUID actorId, UUID examId, SaveAnswersRequest request) {
        var exam = enter(actorId, examId);
        requireOpen(exam);
        requireTime(exam);
        write(exam, request.answers());
        return toResponse(exam);
    }

    @Override
    @Transactional
    public AttemptSection openSection(UUID actorId, UUID examId, UUID sectionId) {
        var exam = enter(actorId, examId);
        requireOpen(exam);
        requireTime(exam);
        return exam.sections()
                .filter(section -> section.getSectionId().equals(sectionId))
                .findAny()
                .orElseThrow(() -> new ApiException(MockExamError.EXAM_PART_CLOSED, null));
    }

    @Override
    @Transactional
    public MockExamResponse finish(UUID actorId, UUID examId, FinishSkillRequest request) {
        var exam = enter(actorId, examId);
        if (exam.attempt().getStatus() == AttemptStatus.ABANDONED)
            throw new ApiException(MockExamError.EXAM_CLOSED, null);
        // Closed before, by an earlier click or by the clock: the first time counts.
        if (closed(exam, request.skill())) return toResponse(exam);
        if (exam.run().getCurrentSkill() != request.skill())
            throw new ApiException(MockExamError.EXAM_PART_CLOSED, null);
        requireOpen(exam);
        write(exam, request.answers());
        var deadline = exam.run().getSectionDeadlineAt();
        close(exam.attempt(), exam.run(), exam.now().isAfter(deadline) ? deadline : exam.now());
        return toResponse(exam);
    }

    private static boolean closed(Exam exam, Skill skill) {
        return exam.attempt().getSections().stream()
                .filter(section -> section.getSkill() == skill)
                .allMatch(section -> section.getStatus() == SectionStatus.SUBMITTED);
    }

    private void write(Exam exam, List<AnswerItem> answers) {
        if (!answers.isEmpty())
            attempts.write(exam.attempt(), exam.run().getCurrentSkill(), answers);
    }

    @Override
    @Transactional
    public MockExamResponse goOn(UUID actorId, UUID examId) {
        var exam = enter(actorId, examId);
        if (exam.onBreak())
            open(exam.attempt(), exam.run(), exam.run().getCurrentSkill(), exam.now());
        return toResponse(exam);
    }

    @Override
    @Transactional
    public MockExamResponse abandon(UUID actorId, UUID examId) {
        var exam = enter(actorId, examId);
        if (exam.attempt().getStatus() == AttemptStatus.ABANDONED) return toResponse(exam);
        if (exam.attempt().getStatus() != AttemptStatus.IN_PROGRESS)
            throw new ApiException(MockExamError.EXAM_CLOSED, null);
        exam.attempt().setStatus(AttemptStatus.ABANDONED);
        exam.run().open(null, null, null);
        return toResponse(exam);
    }

    @Override
    @Transactional
    public void closeOverdue(UUID examId) {
        enter(attempts.lockExam(examId));
    }

    private Exam enter(UUID actorId, UUID examId) {
        return enter(attempts.lockExam(actorId, examId));
    }

    /** Closes every part whose time ran out while nobody was looking. */
    private Exam enter(Attempt attempt) {
        // Read behind the lock: whoever had it before may have closed a part.
        var now = now();
        var run = runs.findByAttemptId(attempt.getId()).orElseThrow();
        while (run.getCurrentSkill() != null
                && ExamClockPolicy.over(run.getSectionDeadlineAt(), now))
            close(attempt, run, run.getSectionDeadlineAt());
        return new Exam(attempt, run, now);
    }

    private void close(Attempt attempt, MockExamRun run, Instant at) {
        var skill = run.getCurrentSkill();
        attempt.getSections().stream()
                .filter(section -> section.getSkill() == skill)
                .forEach(section -> {
                    section.setStatus(SectionStatus.SUBMITTED);
                    section.setSubmittedAt(at);
                });
        var next = ExamClockPolicy.after(skill);
        if (next.isPresent()) {
            open(attempt, run, next.get(), at.plus(ExamClockPolicy.BREAK));
            return;
        }
        run.open(null, null, null);
        run.setSpeakingDeadlineAt(at.plus(ExamClockPolicy.SPEAKING_WINDOW));
        attempts.finish(attempt, at);
    }

    private static void open(Attempt attempt, MockExamRun run, Skill skill, Instant from) {
        run.open(skill, from, from.plus(ExamClockPolicy.time(attempt.getExamCode(), skill)));
        attempt.getSections().stream()
                .filter(section -> section.getSkill() == skill)
                .forEach(section -> {
                    section.setStatus(SectionStatus.IN_PROGRESS);
                    section.setStartedAt(from);
                });
    }

    private static void requireOpen(Exam exam) {
        if (exam.run().getCurrentSkill() == null)
            throw new ApiException(MockExamError.EXAM_CLOSED, null);
        if (exam.onBreak()) throw new ApiException(MockExamError.EXAM_ON_BREAK, null);
    }

    /** After the deadline only {@link #finish} still takes answers, because nobody can go on. */
    private static void requireTime(Exam exam) {
        if (exam.now().isAfter(exam.run().getSectionDeadlineAt()))
            throw new ApiException(MockExamError.EXAM_TIME_UP, null);
    }

    private MockExamResponse toResponse(Exam exam) {
        var stage =
                switch (exam.attempt().getStatus()) {
                    case ABANDONED -> MockExamStage.ABANDONED;
                    case IN_PROGRESS ->
                            exam.onBreak() ? MockExamStage.BREAK : MockExamStage.SECTION;
                    default -> MockExamStage.SUBMITTED;
                };
        return mapper.toResponse(
                exam.attempt(),
                exam.run(),
                title(exam.attempt().getTestId()),
                stage,
                exam.now(),
                attempts.saved(exam.attempt(), exam.run().getCurrentSkill()),
                speaking.describe(exam.attempt(), exam.run()));
    }

    @Override
    @Transactional
    public MockExamResultResponse result(UUID actorId, UUID examId) {
        var exam = enter(actorId, examId);
        var attempt = exam.attempt();
        if (attempt.getSubmittedAt() == null)
            throw new ApiException(MockExamError.EXAM_NOT_SUBMITTED, null);
        var scores =
                scoring.skillScores(Set.of(examId)).getOrDefault(examId, List.of()).stream()
                        .sorted(Comparator.comparing(ScoreResponse::skill))
                        .toList();
        var scored = scores.stream().map(ScoreResponse::skill).toList();
        return mapper.toResult(
                attempt,
                title(attempt.getTestId()),
                attempts.took(actorId, versions(attempt.getTestId()), attempt.getStartedAt()),
                scores,
                Arrays.stream(Skill.values()).filter(skill -> !scored.contains(skill)).toList(),
                scoring.overall(examId).orElse(null),
                speaking.describe(attempt, exam.run()));
    }

    @Override
    @Transactional
    public void stopOn(Collection<UUID> testIds) {
        runs.stopOn(testIds);
    }

    /** The test alone when it no longer exists. */
    private List<UUID> versions(UUID testId) {
        return content.exists(testId) ? content.versions(testId) : List.of(testId);
    }

    private String title(UUID testId) {
        return content.titles(Set.of(testId)).get(testId);
    }

    /** As precise as Postgres stores it, so a reply equals what is read back later. */
    private static Instant now() {
        return Instant.now().truncatedTo(ChronoUnit.MICROS);
    }
}
