package com.bandup.modules.vocabulary.service;

import com.bandup.modules.vocabulary.dto.request.AddIdeaQuestionsRequest;
import com.bandup.modules.vocabulary.dto.request.ListMissingTermsRequest;
import com.bandup.modules.vocabulary.dto.request.SubmitIdeaRequest;
import com.bandup.modules.vocabulary.dto.response.IdeaOverviewResponse;
import com.bandup.modules.vocabulary.dto.response.IdeaResponse;
import com.bandup.modules.vocabulary.dto.response.MissingTermResponse;
import com.bandup.modules.vocabulary.entity.IdeaResult;
import com.bandup.modules.vocabulary.entity.IdeaWork;

import org.springframework.data.domain.Page;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Only the learner sees an answer; to anyone else, admins included, its id is NOT_FOUND. */
public interface IdeaService {
    /** The questions, without any hint. */
    IdeaOverviewResponse overview(UUID actorId);

    /**
     * Skips questions that are there already and returns the others. Callers check the
     * content:publish permission.
     */
    List<IdeaOverviewResponse.Question> addQuestions(AddIdeaQuestionsRequest request);

    /** Only while nobody has answered it. Callers check the content:publish permission. */
    void deleteQuestion(UUID questionId);

    /** Trying again after a failure is a new answer too. */
    IdeaResponse submit(UUID actorId, SubmitIdeaRequest request);

    IdeaResponse get(UUID actorId, UUID exerciseId);

    Page<MissingTermResponse> terms(UUID actorId, ListMissingTermsRequest request);

    /** Makes a card of the word. Does nothing when there is one already. */
    MissingTermResponse saveTerm(UUID actorId, UUID exerciseId, UUID termId);

    void enqueue(UUID exerciseId);

    /** Empty when the answer no longer waits. */
    Optional<IdeaWork> prepare(UUID exerciseId);

    /** Does nothing when the answer no longer waits. */
    void succeed(UUID exerciseId, String model, IdeaResult result);

    /** {@code reason} is a short code. Does nothing when the answer no longer waits. */
    void fail(UUID exerciseId, String reason);
}
