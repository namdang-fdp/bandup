package com.bandup.modules.vocabulary.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.modules.vocabulary.dto.request.AddVocabItemsRequest;
import com.bandup.modules.vocabulary.dto.request.CreateDeckRequest;
import com.bandup.modules.vocabulary.dto.request.ListDecksRequest;
import com.bandup.modules.vocabulary.dto.request.UpdateDeckRequest;
import com.bandup.modules.vocabulary.dto.request.VocabItemRequest;
import com.bandup.modules.vocabulary.dto.response.DeckResponse;
import com.bandup.modules.vocabulary.dto.response.DeckSummaryResponse;
import com.bandup.modules.vocabulary.dto.response.VocabItemResponse;
import com.bandup.modules.vocabulary.entity.Deck;
import com.bandup.modules.vocabulary.entity.DeckCount;
import com.bandup.modules.vocabulary.entity.VocabItem;
import com.bandup.modules.vocabulary.exception.VocabularyError;
import com.bandup.modules.vocabulary.mapper.DeckMapper;
import com.bandup.modules.vocabulary.repository.DeckRepository;
import com.bandup.modules.vocabulary.repository.VocabItemRepository;
import com.bandup.modules.vocabulary.service.DeckService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class DeckServiceImpl implements DeckService {
    private static final RateLimit WRITE_LIMIT = new RateLimit("vocabulary-write", 60, 2000);
    private static final int MAX_DECKS = 100;
    private static final int MAX_ITEMS = 500;

    DeckRepository decks;
    VocabItemRepository items;
    DeckMapper mapper;
    RateLimiter limiter;

    @Override
    @Transactional(readOnly = true)
    public Page<DeckSummaryResponse> list(UUID actorId, ListDecksRequest request) {
        var found =
                decks.findByOwnerIdAndTitleContainingIgnoreCaseOrderByIdDesc(
                        actorId, request.query(), PageRequest.of(request.page(), request.size()));
        var counts =
                items.countByDeck(found.map(Deck::getId).toList()).stream()
                        .collect(Collectors.toMap(DeckCount::deckId, DeckCount::items));
        return found.map(deck -> mapper.toSummary(deck, counts.getOrDefault(deck.getId(), 0L)));
    }

    @Override
    @Transactional
    public DeckResponse create(UUID actorId, CreateDeckRequest request) {
        limiter.check(WRITE_LIMIT, actorId);
        // shortcut: requests at the same moment can pass this together and end a few decks over the
        // limit, lock the owner once that matters.
        if (decks.countByOwnerId(actorId) >= MAX_DECKS)
            throw new ApiException(VocabularyError.TOO_MANY_DECKS, null);
        var deck = new Deck();
        deck.setOwnerId(actorId);
        deck.setTitle(request.title());
        deck.setDescription(request.description());
        // Flushed, so the reply has its creation time.
        decks.saveAndFlush(deck);
        return mapper.toResponse(deck, add(deck, request.items()));
    }

    @Override
    @Transactional(readOnly = true)
    public DeckResponse get(UUID actorId, UUID deckId) {
        var deck =
                decks.findByIdAndOwnerId(deckId, actorId)
                        .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
        return mapper.toResponse(deck, items.findByDeckIdOrderById(deckId));
    }

    @Override
    @Transactional
    public DeckResponse update(UUID actorId, UUID deckId, UpdateDeckRequest request) {
        var deck = locked(actorId, deckId);
        deck.setTitle(request.title());
        deck.setDescription(request.description());
        return mapper.toResponse(deck, items.findByDeckIdOrderById(deckId));
    }

    @Override
    @Transactional
    public void delete(UUID actorId, UUID deckId) {
        decks.delete(locked(actorId, deckId));
    }

    @Override
    @Transactional
    public List<VocabItemResponse> addItems(
            UUID actorId, UUID deckId, AddVocabItemsRequest request) {
        var deck = locked(actorId, deckId);
        limiter.check(WRITE_LIMIT, actorId);
        if (items.countByDeckId(deckId) + request.items().size() > MAX_ITEMS)
            throw new ApiException(VocabularyError.DECK_FULL, null);
        return add(deck, request.items()).stream().map(mapper::toResponse).toList();
    }

    @Override
    @Transactional
    public VocabItemResponse updateItem(
            UUID actorId, UUID deckId, UUID itemId, VocabItemRequest request) {
        return mapper.toResponse(fill(item(actorId, deckId, itemId), request));
    }

    @Override
    @Transactional
    public void deleteItem(UUID actorId, UUID deckId, UUID itemId) {
        items.delete(item(actorId, deckId, itemId));
    }

    private VocabItem item(UUID actorId, UUID deckId, UUID itemId) {
        locked(actorId, deckId);
        return items.findByIdAndDeckId(itemId, deckId)
                .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
    }

    private List<VocabItem> add(Deck deck, List<VocabItemRequest> requests) {
        return items.saveAll(
                requests.stream().map(request -> fill(new VocabItem(deck), request)).toList());
    }

    private static VocabItem fill(VocabItem item, VocabItemRequest request) {
        item.setTerm(request.term());
        item.setMeaningVi(request.meaningVi());
        item.setPartOfSpeech(request.partOfSpeech());
        item.setIpa(request.ipa());
        item.setExampleEn(request.exampleEn());
        item.setExampleVi(request.exampleVi());
        item.setCollocations(request.collocations());
        return item;
    }

    /** Every write to a deck starts here: the row lock makes them take turns. */
    private Deck locked(UUID actorId, UUID deckId) {
        return decks.findLockedByIdAndOwnerId(deckId, actorId)
                .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
    }
}
