package com.bandup.modules.content.generation.service;

import com.bandup.infrastructure.storage.ObjectStorage.StoredObject;
import com.bandup.modules.content.catalog.dto.request.SaveTestRequest;
import com.bandup.modules.content.catalog.dto.response.TestSampleResponse;
import com.bandup.modules.content.catalog.enumType.ExamCode;
import com.bandup.modules.content.catalog.enumType.QuestionType;
import com.bandup.modules.content.generation.dto.request.ListSamplesRequest;
import com.bandup.modules.content.generation.dto.request.StartGenerationRequest;
import com.bandup.modules.content.generation.dto.response.GenerationEstimateResponse;
import com.bandup.modules.content.generation.dto.response.GenerationOverviewResponse;
import com.bandup.modules.content.generation.dto.response.GenerationResponse;
import com.bandup.modules.content.generation.entity.GeneratedPart;
import com.bandup.modules.content.generation.entity.GenerationSpec;
import com.bandup.modules.content.generation.enumType.GenerationFailure;
import com.bandup.modules.content.importing.dto.response.TestSourceResponse;
import com.bandup.modules.content.importing.entity.ImportMark;

import java.util.List;
import java.util.UUID;

/**
 * Parts of tests that AI writes. Callers check that the user may review content. People only reach
 * their own generations; pass {@code limited} for everybody but administrators.
 */
public interface TestGenerationService {
    GenerationOverviewResponse overview(UUID actorId, boolean limited);

    List<TestSampleResponse> samples(ListSamplesRequest request);

    GenerationEstimateResponse estimate(UUID actorId, StartGenerationRequest request);

    GenerationResponse start(UUID actorId, boolean limited, StartGenerationRequest request);

    GenerationResponse get(UUID actorId, UUID generationId);

    /** Goes on where a failed one stopped, and takes a use of the day again. */
    GenerationResponse retry(UUID actorId, boolean limited, UUID generationId);

    void delete(UUID actorId, UUID generationId);

    /** Places to check in your generated test. Without files, as there is no original. */
    TestSourceResponse check(UUID actorId, UUID testId);

    /**
     * What the job sends to have the part written. The same row always gives the same input.
     *
     * @param problems what was wrong with the version before
     */
    record Brief(
            ExamCode examCode,
            String part,
            List<QuestionType> questionTypes,
            int minQuestions,
            int maxQuestions,
            String level,
            String topic,
            List<String> samples,
            List<String> problems) {}

    Brief brief(ExamCode examCode, GenerationSpec spec, List<String> problems);

    /**
     * Keeps a part that passed, with a place for every sound it needs. Returns the one to go on
     * with: a second run may have been first.
     */
    GeneratedPart keep(UUID generationId, GeneratedPart part);

    /**
     * @param recording of a listening part, or null
     */
    void complete(
            UUID generationId,
            SaveTestRequest test,
            StoredObject recording,
            List<ImportMark> marks);

    void fail(UUID generationId, GenerationFailure error);

    /** Ends generations whose job is lost, so their author can start another. */
    void failHanging();
}
