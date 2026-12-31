package com.bandup.modules.vocabulary.service.impl;

import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.modules.intake.api.IntakeItemApi;
import com.bandup.modules.vocabulary.dto.request.AddVocabItemsRequest;
import com.bandup.modules.vocabulary.dto.request.CreateDeckRequest;
import com.bandup.modules.vocabulary.dto.request.LookUpTermsRequest;
import com.bandup.modules.vocabulary.dto.request.VocabItemRequest;
import com.bandup.modules.vocabulary.dto.response.AppendedCardsResponse;
import com.bandup.modules.vocabulary.dto.response.KnownTermsResponse;
import com.bandup.modules.vocabulary.entity.KnownCard;
import com.bandup.modules.vocabulary.repository.SubmittedCardRepository;
import com.bandup.modules.vocabulary.repository.VocabItemRepository;
import com.bandup.modules.vocabulary.service.DeckToolService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class DeckToolServiceImpl implements DeckToolService {
    private static final RateLimit LOOK_UPS = new RateLimit("vocabulary-look-up", 30, 1000);
    private static final int PLACES = 3;

    IntakeItemApi sent;
    VocabItemRepository items;
    SubmittedCardRepository cards;
    RateLimiter limiter;

    private record Meaning(String term, String meaningVi) {
        static Meaning of(VocabItemRequest card) {
            return new Meaning(lower(card.term()), lower(card.meaningVi()));
        }
    }

    @Override
    public AppendedCardsResponse append(
            UUID senderId, boolean bulk, UUID itemId, AddVocabItemsRequest request) {
        var result = new AtomicReference<AppendedCardsResponse>();
        sent.change(
                senderId,
                bulk,
                itemId,
                CreateDeckRequest.class,
                deck -> {
                    var all = new ArrayList<>(deck.items());
                    var known = new HashSet<Meaning>();
                    deck.items().forEach(card -> known.add(Meaning.of(card)));
                    for (var card : request.items()) if (known.add(Meaning.of(card))) all.add(card);
                    int added = all.size() - deck.items().size();
                    result.set(
                            new AppendedCardsResponse(
                                    added, request.items().size() - added, all.size()));
                    return new CreateDeckRequest(
                            deck.title(),
                            deck.description(),
                            deck.kind(),
                            deck.topic(),
                            deck.shelf(),
                            deck.source(),
                            deck.testId(),
                            deck.partCode(),
                            all);
                });
        return result.get();
    }

    @Override
    public KnownTermsResponse lookUp(UUID userId, LookUpTermsRequest request) {
        limiter.check(LOOK_UPS, userId);
        Map<String, String> asked = new LinkedHashMap<>();
        for (var term : request.terms()) asked.putIfAbsent(lower(term), term);
        Map<String, Map<UUID, KnownTermsResponse.Place>> found = new LinkedHashMap<>();
        collect(found, items.findKnown(userId, asked.keySet()), true);
        // shortcut: reads every shared deck that has one of the words, limit it in SQL once common
        // words are in hundreds of them.
        collect(found, cards.findShared(asked.keySet()), false);
        var known = new ArrayList<KnownTermsResponse.Known>();
        var unknown = new ArrayList<String>();
        asked.forEach((key, term) -> {
            var places = found.get(key);
            if (places == null) unknown.add(term);
            else
                known.add(
                        new KnownTermsResponse.Known(
                                term, places.values().stream().limit(PLACES).toList()));
        });
        return new KnownTermsResponse(known, unknown);
    }

    /** A shared deck of their own is in both lists and counts as their own. */
    private static void collect(
            Map<String, Map<UUID, KnownTermsResponse.Place>> found,
            List<KnownCard> more,
            boolean own) {
        for (var card : more)
            found.computeIfAbsent(lower(card.term()), key -> new LinkedHashMap<>())
                    .putIfAbsent(
                            card.deckId(),
                            new KnownTermsResponse.Place(
                                    card.deckId(), card.title(), card.meaningVi(), own));
    }

    private static String lower(String text) {
        return text.toLowerCase(Locale.ROOT);
    }
}
