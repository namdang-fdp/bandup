package com.bandup.modules.vocabulary.service;

import com.bandup.modules.vocabulary.dto.request.AddAttemptWordsRequest;
import com.bandup.modules.vocabulary.dto.request.SaveMeaningRequest;
import com.bandup.modules.vocabulary.dto.response.AttemptWordsResponse;
import com.bandup.modules.vocabulary.dto.response.ReadingReturnResponse;
import com.bandup.modules.vocabulary.dto.response.SavedWordResponse;
import com.bandup.modules.vocabulary.entity.WordMeanings;
import com.bandup.modules.vocabulary.entity.WordWork;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * The words of what somebody read, once they handed it in. Practice decides whether the learner may
 * see an attempt now; to anyone else its id is NOT_FOUND.
 */
public interface ReadingWordsService {
    AttemptWordsResponse get(UUID actorId, UUID attemptId);

    /** Never asks AI: words of old attempts were saved when nothing was sent to it. */
    AttemptWordsResponse add(UUID actorId, UUID attemptId, AddAttemptWordsRequest request);

    SavedWordResponse saveMeaning(UUID actorId, UUID wordId, SaveMeaningRequest request);

    /** Parts worth doing again, now that the learner knows their words. */
    List<ReadingReturnResponse> returns(UUID actorId);

    /** Does nothing for an attempt without saved words. */
    void enqueue(UUID attemptId);

    /** Makes cards of the saved words. Those nobody knows wait for AI. Safe to repeat. */
    void collect(UUID attemptId);

    /** What AI is asked. Empty when no word waits. */
    Optional<WordWork> waiting(UUID attemptId);

    /** Makes cards of the answer. Words that no longer wait are left alone. */
    void settle(UUID attemptId, WordWork work, WordMeanings answer);

    /** Leaves the words that still wait to the learner. */
    void giveUp(UUID attemptId);
}
