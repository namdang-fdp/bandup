package com.bandup.modules.vocabulary.service;

import com.bandup.modules.vocabulary.dto.request.AddVocabItemsRequest;
import com.bandup.modules.vocabulary.dto.request.CreateDeckRequest;
import com.bandup.modules.vocabulary.dto.request.ListDecksRequest;
import com.bandup.modules.vocabulary.dto.request.ReviewItemsRequest;
import com.bandup.modules.vocabulary.dto.request.UpdateDeckRequest;
import com.bandup.modules.vocabulary.dto.request.VocabItemRequest;
import com.bandup.modules.vocabulary.dto.response.DeckResponse;
import com.bandup.modules.vocabulary.dto.response.DeckSummaryResponse;
import com.bandup.modules.vocabulary.dto.response.VocabItemResponse;

import org.springframework.data.domain.Page;

import java.util.List;
import java.util.UUID;

/** Only the owner sees a deck; to anyone else, admins included, its id is NOT_FOUND. */
public interface DeckService {
    /** Newest first. */
    Page<DeckSummaryResponse> list(UUID actorId, ListDecksRequest request);

    DeckResponse create(UUID actorId, CreateDeckRequest request);

    DeckResponse get(UUID actorId, UUID deckId);

    DeckResponse update(UUID actorId, UUID deckId, UpdateDeckRequest request);

    void delete(UUID actorId, UUID deckId);

    /** All of them or none. */
    List<VocabItemResponse> addItems(UUID actorId, UUID deckId, AddVocabItemsRequest request);

    /** Replaces the whole card and keeps its review history. */
    VocabItemResponse updateItem(UUID actorId, UUID deckId, UUID itemId, VocabItemRequest request);

    void deleteItem(UUID actorId, UUID deckId, UUID itemId);

    /** Records all answers or none. Returns every card that was answered once, in deck order. */
    List<VocabItemResponse> review(UUID actorId, UUID deckId, ReviewItemsRequest request);
}
