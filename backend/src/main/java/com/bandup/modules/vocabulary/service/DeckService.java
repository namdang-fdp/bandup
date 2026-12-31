package com.bandup.modules.vocabulary.service;

import com.bandup.modules.vocabulary.dto.request.AddVocabItemsRequest;
import com.bandup.modules.vocabulary.dto.request.CreateDeckCoverUploadRequest;
import com.bandup.modules.vocabulary.dto.request.CreateDeckRequest;
import com.bandup.modules.vocabulary.dto.request.FindSharedWordsRequest;
import com.bandup.modules.vocabulary.dto.request.ListDecksRequest;
import com.bandup.modules.vocabulary.dto.request.ListSharedDecksRequest;
import com.bandup.modules.vocabulary.dto.request.ReviewItemsRequest;
import com.bandup.modules.vocabulary.dto.request.SaveDeckCoverRequest;
import com.bandup.modules.vocabulary.dto.request.SaveMatchRecordRequest;
import com.bandup.modules.vocabulary.dto.request.UpdateDeckRequest;
import com.bandup.modules.vocabulary.dto.request.VocabItemRequest;
import com.bandup.modules.vocabulary.dto.response.DeckCoverUploadResponse;
import com.bandup.modules.vocabulary.dto.response.DeckResponse;
import com.bandup.modules.vocabulary.dto.response.DeckSummaryResponse;
import com.bandup.modules.vocabulary.dto.response.MatchRecordResponse;
import com.bandup.modules.vocabulary.dto.response.SharedDeckResponse;
import com.bandup.modules.vocabulary.dto.response.SharedDeckSummaryResponse;
import com.bandup.modules.vocabulary.dto.response.SharedWordResponse;
import com.bandup.modules.vocabulary.dto.response.VocabItemResponse;
import com.bandup.modules.vocabulary.entity.KeptWord;
import com.bandup.modules.vocabulary.enumType.VocabSource;

import org.springframework.data.domain.Page;

import java.util.List;
import java.util.UUID;

/**
 * Only the owner sees their deck; to anyone else, admins included, its id is NOT_FOUND. What was
 * approved of a shared deck is read and copied by everybody, without its owner or their progress.
 * {@link DeckReviewService} has the way into the library.
 */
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

    /** Keeps the time when it beats the one before. */
    MatchRecordResponse saveMatchRecord(UUID actorId, UUID deckId, SaveMatchRecordRequest request);

    DeckCoverUploadResponse createCoverUpload(UUID actorId, CreateDeckCoverUploadRequest request);

    /** Replaces the picture before. */
    DeckResponse saveCover(UUID actorId, UUID deckId, SaveDeckCoverRequest request);

    /** Also succeeds without one. */
    DeckResponse deleteCover(UUID actorId, UUID deckId);

    /** Newest first. */
    Page<SharedDeckSummaryResponse> listShared(UUID actorId, ListSharedDecksRequest request);

    /** Words of the library with this in them, the closest first. */
    List<SharedWordResponse> findSharedWords(FindSharedWordsRequest request);

    SharedDeckResponse getShared(UUID actorId, UUID deckId);

    /** A new deck of the actor's own, without any progress. Later changes do not reach it. */
    DeckResponse copyShared(UUID actorId, UUID deckId);

    /**
     * The deck of one item of a package. Does nothing when the item has one already.
     *
     * @param limited whether the limits of an ordinary person apply
     */
    void createFromIntake(UUID ownerId, boolean limited, UUID itemId, CreateDeckRequest request);

    /** The owner's deck as they would send it again. */
    CreateDeckRequest toRequest(UUID ownerId, UUID deckId);

    /**
     * Replaces the whole deck. A card whose word stays keeps its progress.
     *
     * @param before what {@link #toRequest} gave
     * @return false when the deck is no longer that; nothing was changed then
     */
    boolean replace(UUID ownerId, UUID deckId, CreateDeckRequest before, CreateDeckRequest data);

    /**
     * Puts one card into the owner's deck of saved words, which is made with the first one and does
     * not count against the limit on decks.
     */
    KeptWord keepWord(UUID ownerId, VocabItemRequest card, VocabSource source);

    /** Deletes the file unless a deck or a submission still has it. Never fails. */
    void deleteUnusedCover(String coverKey);
}
