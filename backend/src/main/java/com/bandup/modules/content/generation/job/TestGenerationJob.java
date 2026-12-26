package com.bandup.modules.content.generation.job;

import static com.bandup.modules.content.generation.enumType.GenerationAudioKind.JOINED;
import static com.bandup.modules.content.generation.enumType.GenerationAudioKind.PIECE;
import static com.bandup.modules.content.generation.enumType.GenerationFailure.DRAFTS_TOO_LARGE;
import static com.bandup.modules.content.generation.enumType.GenerationFailure.TOO_MANY_DRAFTS;

import com.bandup.common.exception.ApiException;
import com.bandup.infrastructure.ai.AiRefusedException;
import com.bandup.infrastructure.ai.AiServiceAdapter;
import com.bandup.infrastructure.ai.AiUnavailableException;
import com.bandup.infrastructure.job.JobIds;
import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.infrastructure.storage.ObjectStorage.StoredObject;
import com.bandup.modules.content.catalog.dto.request.SaveTestRequest;
import com.bandup.modules.content.catalog.enumType.ExamCode;
import com.bandup.modules.content.catalog.enumType.MediaKind;
import com.bandup.modules.content.catalog.enumType.QuestionType;
import com.bandup.modules.content.catalog.enumType.QuestionType.Shape;
import com.bandup.modules.content.catalog.enumType.SourceType;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.content.catalog.service.TestDraftService;
import com.bandup.modules.content.generation.entity.GeneratedPart;
import com.bandup.modules.content.generation.entity.GenerationAudio;
import com.bandup.modules.content.generation.entity.TestGeneration;
import com.bandup.modules.content.generation.enumType.GenerationFailure;
import com.bandup.modules.content.generation.enumType.GenerationStatus;
import com.bandup.modules.content.generation.enumType.GenerationStep;
import com.bandup.modules.content.generation.policy.PartPlanPolicy;
import com.bandup.modules.content.generation.policy.SamplePolicy;
import com.bandup.modules.content.generation.policy.ScriptPolicy;
import com.bandup.modules.content.generation.policy.ShufflePolicy;
import com.bandup.modules.content.generation.policy.SolutionPolicy;
import com.bandup.modules.content.generation.repository.GenerationAudioRepository;
import com.bandup.modules.content.generation.repository.TestGenerationRepository;
import com.bandup.modules.content.generation.service.TestGenerationService;
import com.bandup.modules.content.importing.entity.ImportMark;

import jakarta.validation.Validator;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.jobrunr.jobs.annotations.Job;
import org.jobrunr.jobs.context.JobContext;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

/**
 * Writes one part of a test and stores it as a draft. No transaction is open while ai-service
 * works. Every call has a request id made of the generation, the attempt of the person and the
 * step, so running again costs nothing for the steps that are done. Contract:
 * ai-service/tests/contract/.
 */
@Slf4j
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TestGenerationJob {
    /** With the pauses of JobRunr about six minutes. ai-service pays at most six tries. */
    private static final int RETRIES = 5;

    /** The first version and two more. */
    private static final int VERSIONS = 3;

    /** ai-service takes this many, and more would not help a model. */
    private static final int MAX_PROBLEMS = 20;

    private static final String COPIED = "SAMPLE_COPIED";

    /** A little more than the deadlines of ai-service. */
    private static final Duration WRITING_TIMEOUT = Duration.ofSeconds(275);

    private static final Duration SOLVING_TIMEOUT = Duration.ofSeconds(215);
    private static final Duration SPEAKING_TIMEOUT = Duration.ofSeconds(100);

    /** One file at a time in ai-service, about five seconds each. */
    private static final Duration JOINING_TIMEOUT = Duration.ofSeconds(135);

    /** Longer than either of those. GenerationUpkeepJob counts on it being short. */
    private static final Duration LINK_TTL = Duration.ofMinutes(5);

    private static final Duration PAUSE = Duration.ofSeconds(5);

    record SolveInput(ExamCode examCode, String part, String passage, List<OpenGroup> groups) {}

    /** Without a place for answers and explanations. */
    record OpenGroup(
            QuestionType questionType,
            String instructions,
            String text,
            List<SaveTestRequest.Option> options,
            List<OpenQuestion> questions) {}

    record OpenQuestion(int number, String text, List<SaveTestRequest.Option> options) {}

    record PieceInput(String text, String speaker, String uploadUrl) {}

    record JoinInput(List<JoinPiece> pieces, String uploadUrl) {}

    record JoinPiece(String url, int pauseMs) {}

    record Sound(long sizeBytes) {}

    record Solutions(List<SolutionPolicy.Solution> solutions) {}

    /** Trying the same again is useless. */
    private static class Failed extends RuntimeException {
        final GenerationFailure error;

        Failed(GenerationFailure error) {
            super(error.name());
            this.error = error;
        }
    }

    /** Somebody else ended the generation. */
    private static class Ended extends RuntimeException {}

    TestGenerationRepository generations;
    GenerationAudioRepository audio;
    TestGenerationService service;
    TestDraftService drafts;
    AiServiceAdapter ai;
    ObjectStorage storage;
    Validator validator;

    @Job(name = "Write the test of generation %0", retries = RETRIES)
    public void run(UUID generationId, JobContext context) {
        run(generationId, context != JobContext.Null && context.currentRetry() >= RETRIES);
    }

    /**
     * What a retry may repair leaves this method, so JobRunr tries again.
     *
     * @param last no more retry will come
     */
    public void run(UUID generationId, boolean last) {
        var row =
                generations
                        .findById(generationId)
                        .filter(g -> g.getStatus() == GenerationStatus.RUNNING)
                        .orElse(null);
        if (row == null) return;
        try {
            make(row);
        } catch (Ended e) {
            log.info("Generation {} ended while it was running", generationId);
        } catch (Failed e) {
            service.fail(generationId, e.error);
        } catch (AiRefusedException e) {
            log.warn("No draft for generation {}: {}", generationId, e.getMessage());
            service.fail(generationId, GenerationFailure.AI_FAILED);
        } catch (RuntimeException e) {
            if (!last) throw e;
            log.error("Generation {} failed for good: {}", generationId, e.getClass().getName());
            service.fail(generationId, GenerationFailure.AI_FAILED);
        }
    }

    private void make(TestGeneration row) {
        var plan =
                drafts.parts(row.getExamCode()).stream()
                        .filter(part -> part.code().equals(row.getSpec().partCode()))
                        .findFirst()
                        .map(part -> PartPlanPolicy.of(part, row.getExamCode() == ExamCode.VSTEP))
                        .orElseThrow();
        var part = row.getPart() == null ? write(row, plan) : row.getPart();
        var pieces = audio.findByGenerationIdAndKindOrderByOrderIndex(row.getId(), PIECE);
        String transcript = transcript(pieces);
        var marks = solve(row, part, transcript);
        var recording = pieces.isEmpty() ? null : record(row, pieces);
        var section = recorded(part.section(), transcript, recording);
        try {
            service.complete(row.getId(), test(row, plan, section), recording, marks);
        } catch (ApiException e) {
            for (var full : List.of(TOO_MANY_DRAFTS, DRAFTS_TOO_LARGE))
                if (e.code().name().equals(full.name())) throw new Failed(full);
            throw e;
        }
    }

    /** From what the voices read, not from the script. */
    private static String transcript(List<GenerationAudio> pieces) {
        return ScriptPolicy.transcript(
                pieces.stream()
                        .map(piece ->
                                new ScriptPolicy.Piece(
                                        piece.getSpeaker(), piece.getText(), piece.getPauseMs()))
                        .toList());
    }

    private static SaveTestRequest.Section recorded(
            SaveTestRequest.Section section, String transcript, StoredObject recording) {
        if (transcript.isEmpty()) return section;
        return new SaveTestRequest.Section(
                section.partCode(),
                section.title(),
                section.instructions(),
                section.durationSeconds(),
                new SaveTestRequest.SectionContent(null, transcript),
                recording == null
                        ? List.of()
                        : List.of(
                                new SaveTestRequest.Media(MediaKind.AUDIO, null, recording.key())),
                section.groups());
    }

    private static SaveTestRequest test(
            TestGeneration row, PartPlanPolicy plan, SaveTestRequest.Section section) {
        return new SaveTestRequest(
                row.getExamCode(),
                TestKind.PART,
                section.title() == null ? row.getSpec().topic() : section.title(),
                null,
                plan.minutes() * 60,
                SourceType.AI_GENERATED,
                null,
                List.of(section));
    }

    // Writing

    private GeneratedPart write(TestGeneration row, PartPlanPolicy plan) {
        List<String> problems = List.of();
        for (int version = 0; version < VERSIONS; version++) {
            progress(row, GenerationStep.WRITING, version, VERSIONS);
            var brief = service.brief(row.getExamCode(), row.getSpec(), problems);
            var part =
                    ask(
                            row,
                            "generated-parts",
                            row.getAttempt() + ":" + version,
                            brief,
                            GeneratedPart.class,
                            WRITING_TIMEOUT);
            problems = problems(row, plan, part, brief.samples());
            if (problems.isEmpty())
                return service.keep(
                        row.getId(),
                        new GeneratedPart(
                                ShufflePolicy.shuffle(part.section(), row.getId()),
                                part.scripts()));
            log.warn("Generation {}, version {}: {}", row.getId(), version, problems);
        }
        throw new Failed(
                problems.contains(COPIED)
                        ? GenerationFailure.SAMPLE_COPIED
                        : GenerationFailure.BROKE_RULES);
    }

    /** Codes only, never words of the model: they go into the instructions of the next version. */
    private List<String> problems(
            TestGeneration row, PartPlanPolicy plan, GeneratedPart part, List<String> samples) {
        var test = test(row, plan, part.section());
        if (!validator.validate(test).isEmpty()) return List.of("TOO_LONG");
        List<String> problems = new ArrayList<>(drafts.problems(test));
        // Every group of VSTEP has its own recording, a part of IELTS has one.
        problems.addAll(ScriptPolicy.problems(part, row.getExamCode() == ExamCode.VSTEP));
        int questions =
                part.section().groups().stream()
                        .flatMapToInt(group ->
                                group.questions().stream()
                                        .mapToInt(question ->
                                                group.questionType().getShape() == Shape.MANY
                                                        ? question.answers().size()
                                                        : 1))
                        .sum();
        if (!plan.allows(questions)) problems.add("QUESTION_COUNT");
        if (SamplePolicy.copied(part, samples)) problems.add(COPIED);
        return problems.stream().distinct().limit(MAX_PROBLEMS).toList();
    }

    // Solving

    private List<ImportMark> solve(TestGeneration row, GeneratedPart part, String transcript) {
        var section = part.section();
        boolean open =
                section.groups().stream()
                        .allMatch(group -> group.questionType().getShape() == Shape.OPEN);
        if (open) return List.of();
        progress(row, GenerationStep.SOLVING, 0, 1);
        var input =
                new SolveInput(
                        row.getExamCode(),
                        section.partCode(),
                        transcript.isEmpty() && section.content() != null
                                ? section.content().passage()
                                : transcript,
                        section.groups().stream().map(TestGenerationJob::open).toList());
        var found =
                ask(
                        row,
                        "part-solutions",
                        String.valueOf(row.getAttempt()),
                        input,
                        Solutions.class,
                        SOLVING_TIMEOUT);
        return SolutionPolicy.check(section, found.solutions());
    }

    private static OpenGroup open(SaveTestRequest.Group group) {
        var content = group.content();
        return new OpenGroup(
                group.questionType(),
                group.instructions(),
                content == null ? null : content.text(),
                content == null ? List.of() : orEmpty(content.options()),
                group.questions().stream()
                        .map(question ->
                                new OpenQuestion(
                                        question.number(),
                                        Objects.toString(question.prompt().text(), ""),
                                        orEmpty(question.prompt().options())))
                        .toList());
    }

    private static <T> List<T> orEmpty(List<T> list) {
        return list == null ? List.of() : list;
    }

    // Speaking

    /** Only what is not stored yet, so a second run pays for the missing pieces alone. */
    private StoredObject record(TestGeneration row, List<GenerationAudio> pieces) {
        var joined =
                audio.findByGenerationIdAndKindOrderByOrderIndex(row.getId(), JOINED).getFirst();
        Long size = joined.getSizeBytes();
        if (size == null) {
            for (int i = 0; i < pieces.size(); i++) {
                progress(row, GenerationStep.SPEAKING, i, pieces.size());
                if (pieces.get(i).getSizeBytes() == null) speak(row, pieces.get(i));
            }
            progress(row, GenerationStep.JOINING, 0, 1);
            size = join(row, pieces, joined);
        }
        return new StoredObject(joined.getObjectKey(), "audio/mpeg", size);
    }

    private void speak(TestGeneration row, GenerationAudio piece) {
        var sound =
                ask(
                        row,
                        "speech-pieces",
                        row.getAttempt() + ":" + piece.getOrderIndex(),
                        new PieceInput(piece.getText(), piece.getSpeaker(), writeLink(piece)),
                        Sound.class,
                        SPEAKING_TIMEOUT);
        audio.stored(piece.getId(), sound.sizeBytes());
    }

    private long join(TestGeneration row, List<GenerationAudio> pieces, GenerationAudio joined) {
        var input =
                new JoinInput(
                        pieces.stream()
                                .map(piece ->
                                        new JoinPiece(
                                                storage.presignInternalRead(
                                                        piece.getObjectKey(), LINK_TTL),
                                                piece.getPauseMs()))
                                .toList(),
                        writeLink(joined));
        try {
            var sound =
                    ask(
                            row,
                            "joined-speech",
                            String.valueOf(row.getAttempt()),
                            input,
                            Sound.class,
                            JOINING_TIMEOUT);
            audio.stored(joined.getId(), sound.sizeBytes());
            return sound.sizeBytes();
        } catch (AiRefusedException e) {
            // A piece is broken, nobody knows which. The next attempt has all of them read again.
            audio.forgetStored(row.getId());
            throw e;
        }
    }

    private String writeLink(GenerationAudio sound) {
        audio.touch(sound.getId(), Instant.now());
        return storage.presignInternalWrite(sound.getObjectKey(), LINK_TTL);
    }

    // Calls

    /** Waits for a call that an earlier run of this job left behind. */
    private <T> T ask(
            TestGeneration row,
            String path,
            String detail,
            Object input,
            Class<T> type,
            Duration timeout) {
        var requestId = JobIds.stable("content.generation:" + path + ":" + detail, row.getId());
        var end = Instant.now().plus(timeout);
        while (true) {
            try {
                return ai.post(
                                "/internal/v1/" + path,
                                requestId,
                                row.getRequestedBy(),
                                input,
                                type,
                                timeout)
                        .result();
            } catch (AiUnavailableException e) {
                if (!"OPERATION_IN_PROGRESS".equals(e.getMessage()) || Instant.now().isAfter(end))
                    throw e;
            }
            try {
                Thread.sleep(PAUSE);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                throw new AiUnavailableException("INTERRUPTED");
            }
        }
    }

    private void progress(TestGeneration row, GenerationStep step, int done, int total) {
        if (generations.progress(row.getId(), step, done, total, Instant.now()) == 0)
            throw new Ended();
    }
}
