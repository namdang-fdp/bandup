package com.bandup.modules.content.generation.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.ai.AiGate;
import com.bandup.infrastructure.ai.AiRefusedException;
import com.bandup.infrastructure.ai.AiServiceAdapter;
import com.bandup.infrastructure.ai.AiUnavailableException;
import com.bandup.infrastructure.job.JobIds;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.infrastructure.storage.ObjectStorage.StoredObject;
import com.bandup.modules.content.catalog.dto.request.SaveTestRequest;
import com.bandup.modules.content.catalog.dto.response.TestSampleResponse;
import com.bandup.modules.content.catalog.enumType.ExamCode;
import com.bandup.modules.content.catalog.service.TestCatalogService;
import com.bandup.modules.content.catalog.service.TestDraftService;
import com.bandup.modules.content.exception.AiWorkError;
import com.bandup.modules.content.generation.dto.request.ListSamplesRequest;
import com.bandup.modules.content.generation.dto.request.StartGenerationRequest;
import com.bandup.modules.content.generation.dto.response.GenerationEstimateResponse;
import com.bandup.modules.content.generation.dto.response.GenerationOverviewResponse;
import com.bandup.modules.content.generation.dto.response.GenerationResponse;
import com.bandup.modules.content.generation.entity.GeneratedPart;
import com.bandup.modules.content.generation.entity.GenerationAudio;
import com.bandup.modules.content.generation.entity.GenerationSpec;
import com.bandup.modules.content.generation.entity.GenerationTry;
import com.bandup.modules.content.generation.entity.TestGeneration;
import com.bandup.modules.content.generation.enumType.GenerationAudioKind;
import com.bandup.modules.content.generation.enumType.GenerationFailure;
import com.bandup.modules.content.generation.enumType.GenerationStatus;
import com.bandup.modules.content.generation.exception.GenerationError;
import com.bandup.modules.content.generation.job.TestGenerationJob;
import com.bandup.modules.content.generation.mapper.GenerationMapper;
import com.bandup.modules.content.generation.policy.PartPlanPolicy;
import com.bandup.modules.content.generation.policy.SamplePolicy;
import com.bandup.modules.content.generation.policy.ScriptPolicy;
import com.bandup.modules.content.generation.repository.GenerationAudioRepository;
import com.bandup.modules.content.generation.repository.GenerationTryRepository;
import com.bandup.modules.content.generation.repository.TestGenerationRepository;
import com.bandup.modules.content.generation.service.TestGenerationService;
import com.bandup.modules.content.importing.dto.response.TestSourceResponse;
import com.bandup.modules.content.importing.entity.ImportMark;
import com.bandup.modules.content.policy.AiBudgetPolicy;
import com.bandup.modules.content.service.AiWorkService;
import com.bandup.modules.control.api.ControlApi;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.jobrunr.jobs.context.JobContext;
import org.jobrunr.scheduling.JobScheduler;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.function.Supplier;

@Slf4j
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TestGenerationServiceImpl implements TestGenerationService {
    private static final int USES_PER_DAY = 10;
    private static final int SAMPLES = 2;
    private static final RateLimit ESTIMATE_LIMIT =
            new RateLimit("content-generation-estimate", 30, 500);
    private static final Duration ESTIMATE_TIMEOUT = Duration.ofSeconds(15);

    /** Longer than any single step and the pauses between tries. Each step resets the clock. */
    private static final Duration HANGING = Duration.ofMinutes(30);

    ControlApi control;
    AiGate gate;
    TestGenerationRepository generations;
    GenerationTryRepository tries;
    GenerationAudioRepository audio;
    AiWorkService work;
    TestDraftService drafts;
    TestCatalogService catalog;
    AiServiceAdapter ai;
    RateLimiter limiter;
    JobScheduler jobs;
    GenerationMapper mapper;
    TransactionTemplate transaction;

    @Override
    public GenerationOverviewResponse overview(UUID actorId, boolean limited) {
        return new GenerationOverviewResponse(
                gate.accepting() && control.open(ControlApi.TEST_GENERATION, actorId),
                limited ? (int) Math.max(0, USES_PER_DAY - usedToday(actorId)) : null,
                USES_PER_DAY,
                generations
                        .findFirstByRequestedByAndStatusInOrderByIdDesc(
                                actorId, Set.of(GenerationStatus.RUNNING, GenerationStatus.FAILED))
                        .map(mapper::toResponse)
                        .orElse(null));
    }

    private long usedToday(UUID actorId) {
        return tries.countByUserIdAndCreatedAtGreaterThanEqual(
                actorId, AiBudgetPolicy.startOfDay(Instant.now()));
    }

    @Override
    public List<TestSampleResponse> samples(ListSamplesRequest request) {
        return catalog.samples(request.examCode(), request.partCode(), request.title());
    }

    @Override
    public GenerationEstimateResponse estimate(UUID actorId, StartGenerationRequest request) {
        limiter.check(ESTIMATE_LIMIT, actorId);
        try {
            return ai.post(
                            "/internal/v1/generation-estimates",
                            UUID.randomUUID(),
                            actorId,
                            brief(request.examCode(), spec(request), List.of()),
                            GenerationEstimateResponse.class,
                            ESTIMATE_TIMEOUT)
                    .result();
        } catch (AiUnavailableException | AiRefusedException e) {
            log.warn("No estimate: {}", e.getMessage());
            throw new ApiException(AiWorkError.AI_WORK_UNAVAILABLE, null);
        }
    }

    @Override
    public GenerationResponse start(UUID actorId, boolean limited, StartGenerationRequest request) {
        requireReady(actorId, limited);
        var spec = spec(request);
        // Before a use is taken: a sample may be gone or belong to another exam.
        catalog.sections(request.examCode(), spec.partCode(), spec.sampleIds());
        return begin(
                actorId,
                limited,
                () -> {
                    generations.deleteFailedOf(actorId);
                    var row = new TestGeneration();
                    row.setExamCode(request.examCode());
                    row.setSpec(spec);
                    row.setRequestedBy(actorId);
                    return row;
                });
    }

    private GenerationSpec spec(StartGenerationRequest request) {
        requirePart(request.examCode(), request.partCode());
        var samples =
                request.sampleIds().isEmpty()
                        ? catalog.pickSamples(request.examCode(), request.partCode(), SAMPLES)
                        : request.sampleIds();
        return new GenerationSpec(request.partCode(), request.topic(), request.level(), samples);
    }

    private PartPlanPolicy requirePart(ExamCode examCode, String partCode) {
        return drafts.parts(examCode).stream()
                .filter(part -> part.code().equals(partCode))
                .findFirst()
                .map(part -> PartPlanPolicy.of(part, examCode == ExamCode.VSTEP))
                .orElseThrow(() -> new ApiException(CommonError.INVALID_REQUEST, null));
    }

    @Override
    public GenerationResponse get(UUID actorId, UUID generationId) {
        return mapper.toResponse(own(actorId, generationId));
    }

    @Override
    public GenerationResponse retry(UUID actorId, boolean limited, UUID generationId) {
        requireFailed(own(actorId, generationId));
        requireReady(actorId, limited);
        return begin(actorId, limited, () -> lockedFailed(generationId));
    }

    @Override
    public void delete(UUID actorId, UUID generationId) {
        own(actorId, generationId);
        transaction.executeWithoutResult(status -> generations.delete(lockedFailed(generationId)));
    }

    /** What can be refused before anything is stored. */
    private void requireReady(UUID actorId, boolean limited) {
        work.requireReady(actorId, ControlApi.TEST_GENERATION);
        if (limited) drafts.requireRoom(actorId);
    }

    /** The generation, its slot and its use of the day are stored together or not at all. */
    private GenerationResponse begin(
            UUID actorId, boolean limited, Supplier<TestGeneration> create) {
        var started =
                transaction.execute(status -> {
                    var row = create.get();
                    row.setStatus(GenerationStatus.RUNNING);
                    row.setLimited(limited);
                    row.setAttempt(row.getAttempt() + 1);
                    row.setError(null);
                    row.setStep(null);
                    row.setStepsDone(0);
                    row.setStepsTotal(0);
                    generations.saveAndFlush(row);
                    // One start of a person at a time from here on, so the count is exact.
                    work.start(actorId, row.getId());
                    if (limited) {
                        if (usedToday(actorId) >= USES_PER_DAY)
                            throw new ApiException(GenerationError.GENERATIONS_USED_UP, null);
                        tries.save(new GenerationTry(actorId));
                    }
                    return new Started(mapper.toResponse(row), row.getAttempt());
                });
        // After the commit, or the job could start before its row is there. If this is lost,
        // GenerationUpkeepJob ends the generation.
        UUID id = started.row().id();
        jobs.<TestGenerationJob>enqueue(
                JobIds.stable("content.test-generation:" + started.attempt(), id),
                job -> job.run(id, JobContext.Null));
        return started.row();
    }

    private record Started(GenerationResponse row, int attempt) {}

    @Override
    public TestSourceResponse check(UUID actorId, UUID testId) {
        drafts.get(actorId, testId);
        return new TestSourceResponse(
                List.of(),
                generations
                        .findByTestId(testId)
                        .map(row -> mapper.toMarks(row.getMarks()))
                        .orElse(List.of()));
    }

    // For the job

    @Override
    public Brief brief(ExamCode examCode, GenerationSpec spec, List<String> problems) {
        var plan = requirePart(examCode, spec.partCode());
        return new Brief(
                examCode,
                spec.partCode(),
                plan.questionTypes(),
                plan.minQuestions(),
                plan.maxQuestions(),
                spec.level().name(),
                spec.topic(),
                catalog.sections(examCode, spec.partCode(), spec.sampleIds()).stream()
                        .map(SamplePolicy::text)
                        .filter(text -> !text.isBlank())
                        .toList(),
                problems);
    }

    @Override
    public GeneratedPart keep(UUID generationId, GeneratedPart part) {
        return transaction.execute(status -> {
            var row = lockedRunning(generationId);
            if (row == null) return part;
            if (row.getPart() == null) {
                row.setPart(part);
                audio.saveAll(places(generationId, ScriptPolicy.pieces(part)));
            }
            return row.getPart();
        });
    }

    /** With their keys, so that whatever is stored there has a row to find it by. */
    private static List<GenerationAudio> places(
            UUID generationId, List<ScriptPolicy.Piece> pieces) {
        List<GenerationAudio> places = new ArrayList<>();
        for (var piece : pieces)
            places.add(
                    new GenerationAudio(
                            generationId,
                            GenerationAudioKind.PIECE,
                            places.size(),
                            piece.speaker(),
                            piece.text(),
                            piece.pauseMs(),
                            ObjectStorage.newKey("generated-speech"),
                            null));
        if (!places.isEmpty())
            places.add(
                    new GenerationAudio(
                            generationId,
                            GenerationAudioKind.JOINED,
                            0,
                            null,
                            null,
                            0,
                            ObjectStorage.newKey("content-audio"),
                            null));
        return places;
    }

    @Override
    public void complete(
            UUID generationId,
            SaveTestRequest test,
            StoredObject recording,
            List<ImportMark> marks) {
        var actorId =
                generations.findById(generationId).map(TestGeneration::getRequestedBy).orElse(null);
        if (actorId == null) return;
        drafts.oneAtATime(
                actorId,
                () ->
                        transaction.execute(status -> {
                            var row = lockedRunning(generationId);
                            if (row == null) return null;
                            var draft =
                                    drafts.createGenerated(
                                            actorId, row.isLimited(), test, recording);
                            row.setTestId(draft.id());
                            row.setMarks(marks);
                            // The draft holds it now.
                            row.setPart(null);
                            row.setStatus(GenerationStatus.COMPLETED);
                            work.end(generationId);
                            return null;
                        }));
    }

    @Override
    public void fail(UUID generationId, GenerationFailure error) {
        transaction.executeWithoutResult(status -> fail(lockedRunning(generationId), error));
    }

    @Override
    public void failHanging() {
        var before = Instant.now().minus(HANGING);
        for (var id : generations.findIdsHangingSince(before))
            transaction.executeWithoutResult(status -> {
                var row = lockedRunning(id);
                // A step may have ended between the two reads.
                if (row != null && row.getUpdatedAt().isBefore(before))
                    fail(row, GenerationFailure.TIMEOUT);
            });
    }

    private void fail(TestGeneration row, GenerationFailure error) {
        if (row == null) return;
        row.setStatus(GenerationStatus.FAILED);
        row.setError(error);
        work.end(row.getId());
    }

    private TestGeneration lockedRunning(UUID generationId) {
        return generations
                .findLockedById(generationId)
                .filter(row -> row.getStatus() == GenerationStatus.RUNNING)
                .orElse(null);
    }

    private TestGeneration lockedFailed(UUID generationId) {
        return requireFailed(
                generations
                        .findLockedById(generationId)
                        .orElseThrow(TestGenerationServiceImpl::notFound));
    }

    private static TestGeneration requireFailed(TestGeneration row) {
        if (row.getStatus() != GenerationStatus.FAILED)
            throw new ApiException(GenerationError.GENERATION_NOT_FAILED, null);
        return row;
    }

    private TestGeneration own(UUID actorId, UUID generationId) {
        return generations
                .findByIdAndRequestedBy(generationId, actorId)
                .orElseThrow(TestGenerationServiceImpl::notFound);
    }

    private static ApiException notFound() {
        return new ApiException(CommonError.NOT_FOUND, null);
    }
}
