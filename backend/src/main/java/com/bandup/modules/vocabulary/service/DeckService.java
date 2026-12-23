package com.bandup.modules.vocabulary.service;

import com.bandup.modules.vocabulary.dto.request.CreateDeckRequest;
import com.bandup.modules.vocabulary.dto.request.ListDecksRequest;
import com.bandup.modules.vocabulary.dto.request.UpdateDeckRequest;
import com.bandup.modules.vocabulary.dto.response.DeckResponse;
import com.bandup.modules.vocabulary.dto.response.DeckSummaryResponse;

import org.springframework.data.domain.Page;

import java.util.UUID;

/** Only the owner sees a deck; to anyone else, admins included, its id is NOT_FOUND. */
public interface DeckService {
    /** Newest first. */
    Page<DeckSummaryResponse> list(UUID actorId, ListDecksRequest request);

    DeckResponse create(UUID actorId, CreateDeckRequest request);

    DeckResponse get(UUID actorId, UUID deckId);

    DeckResponse update(UUID actorId, UUID deckId, UpdateDeckRequest request);

    void delete(UUID actorId, UUID deckId);
}
