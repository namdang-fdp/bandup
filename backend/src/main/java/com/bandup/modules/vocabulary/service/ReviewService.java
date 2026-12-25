package com.bandup.modules.vocabulary.service;

import com.bandup.modules.vocabulary.dto.request.ListWordsRequest;
import com.bandup.modules.vocabulary.dto.response.DueWordResponse;
import com.bandup.modules.vocabulary.dto.response.ReviewTodayResponse;
import com.bandup.modules.vocabulary.dto.response.WordResponse;
import com.bandup.modules.vocabulary.enumType.ReviewDirection;

import org.springframework.data.domain.Page;

import java.util.List;
import java.util.UUID;

/** Which words come back when. Answers themselves go through {@link DeckService#review}. */
public interface ReviewService {
    /** One entry for each direction, always both. */
    List<ReviewTodayResponse> today(UUID actorId);

    /** The next words to review today. */
    List<DueWordResponse> due(UUID actorId, ReviewDirection direction);

    Page<WordResponse> words(UUID actorId, ListWordsRequest request);

    /**
     * Computes schedules again that an older version of the rules left, from every answer so far.
     * Does nothing when there are none.
     */
    void rebuild(UUID userId);
}
