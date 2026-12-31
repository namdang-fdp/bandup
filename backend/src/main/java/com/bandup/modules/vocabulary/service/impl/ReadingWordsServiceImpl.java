package com.bandup.modules.vocabulary.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.job.JobIds;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.modules.content.api.ContentApi;
import com.bandup.modules.practice.api.PracticeApi;
import com.bandup.modules.practice.api.dto.LatestPart;
import com.bandup.modules.practice.api.dto.SubmittedAttempt;
import com.bandup.modules.vocabulary.dto.request.AddAttemptWordsRequest;
import com.bandup.modules.vocabulary.dto.request.SaveMeaningRequest;
import com.bandup.modules.vocabulary.dto.request.VocabItemRequest;
import com.bandup.modules.vocabulary.dto.response.AttemptWordsResponse;
import com.bandup.modules.vocabulary.dto.response.ReadingReturnResponse;
import com.bandup.modules.vocabulary.dto.response.SavedWordResponse;
import com.bandup.modules.vocabulary.entity.DeckSubmission;
import com.bandup.modules.vocabulary.entity.KeptWord;
import com.bandup.modules.vocabulary.entity.SavedDeck;
import com.bandup.modules.vocabulary.entity.SavedWord;
import com.bandup.modules.vocabulary.entity.SubmittedCard;
import com.bandup.modules.vocabulary.entity.VocabItem;
import com.bandup.modules.vocabulary.entity.WordEntry;
import com.bandup.modules.vocabulary.entity.WordMeanings;
import com.bandup.modules.vocabulary.entity.WordWork;
import com.bandup.modules.vocabulary.enumType.SavedWordStatus;
import com.bandup.modules.vocabulary.enumType.VocabSource;
import com.bandup.modules.vocabulary.exception.VocabularyError;
import com.bandup.modules.vocabulary.job.WordMeaningJob;
import com.bandup.modules.vocabulary.mapper.DeckMapper;
import com.bandup.modules.vocabulary.policy.ReadingReturnPolicy;
import com.bandup.modules.vocabulary.policy.WordPlacePolicy;
import com.bandup.modules.vocabulary.repository.DeckRepository;
import com.bandup.modules.vocabulary.repository.DeckSubmissionRepository;
import com.bandup.modules.vocabulary.repository.SavedWordRepository;
import com.bandup.modules.vocabulary.repository.SubmittedCardRepository;
import com.bandup.modules.vocabulary.repository.VocabItemRepository;
import com.bandup.modules.vocabulary.service.DeckService;
import com.bandup.modules.vocabulary.service.DictionaryService;
import com.bandup.modules.vocabulary.service.ReadingWordsService;

import jakarta.validation.Validator;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.jobrunr.scheduling.JobScheduler;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ReadingWordsServiceImpl implements ReadingWordsService {
    private static final RateLimit WRITE_LIMIT = new RateLimit("vocabulary-reading", 60, 1000);

    /** Until then the job is still on its way, later the attempt counts as an old one. */
    private static final Duration ON_ITS_WAY = Duration.ofMinutes(2);

    PracticeApi practice;
    ContentApi content;
    DeckService service;
    DictionaryService dictionary;
    DeckRepository decks;
    DeckSubmissionRepository submissions;
    SubmittedCardRepository cards;
    VocabItemRepository items;
    SavedWordRepository words;
    DeckMapper mapper;
    Validator validator;
    RateLimiter limiter;
    JobScheduler jobs;
    TransactionTemplate transaction;

    /** Where a word stands in the marks of an attempt. */
    private record Spot(String partCode, int start) {}

    private record PartCards(DeckSubmission deck, List<SubmittedCard> cards) {}

    @Override
    @Transactional(readOnly = true)
    public AttemptWordsResponse get(UUID actorId, UUID attemptId) {
        return response(practice.submitted(actorId, attemptId));
    }

    private AttemptWordsResponse response(SubmittedAttempt attempt) {
        var ownerId = attempt.userId();
        var shared = shared(attempt);
        var terms =
                shared.values().stream()
                        .flatMap(part -> part.cards().stream())
                        .map(card -> lower(card.getTerm()))
                        .collect(Collectors.toSet());
        var known = terms.isEmpty() ? Set.<String>of() : items.findKnownTerms(ownerId, terms);
        attempt.parts().stream()
                .flatMap(part -> part.words().stream())
                .forEach(word -> terms.add(lower(word.text())));
        var own = own(ownerId, terms);
        var copies =
                decks
                        .findSaved(
                                ownerId,
                                shared.values().stream()
                                        .map(part -> part.deck().getDeck().getId())
                                        .toList())
                        .stream()
                        .collect(Collectors.toMap(SavedDeck::sharedId, SavedDeck::deckId));
        return new AttemptWordsResponse(
                saved(attempt, own),
                full(ownerId),
                attempt.parts().stream().mapToInt(SubmittedAttempt.Part::highlights).sum(),
                attempt.parts().stream().mapToInt(SubmittedAttempt.Part::notes).sum(),
                attempt.parts().stream()
                        .filter(part -> shared.containsKey(part.partCode()))
                        .map(part -> {
                            var found = shared.get(part.partCode());
                            return toDeck(
                                    part,
                                    found,
                                    copies.get(found.deck().getDeck().getId()),
                                    own.keySet(),
                                    known);
                        })
                        .toList());
    }

    private List<SavedWordResponse> saved(SubmittedAttempt attempt, Map<String, VocabItem> own) {
        var rows = rows(attempt.id());
        boolean soon = onItsWay(attempt);
        // Once for all of them. A word without a row has nothing to choose for.
        var entries =
                dictionary.find(
                        rows.values().stream()
                                .filter(row -> choosable(status(row, card(row, own), soon)))
                                .map(SavedWord::getTerm)
                                .toList());
        List<SavedWordResponse> saved = new ArrayList<>();
        for (var part : attempt.parts())
            for (var word : part.words()) {
                var row = rows.get(new Spot(part.partCode(), word.start()));
                var card = row == null ? own.get(lower(word.text())) : card(row, own);
                saved.add(
                        toWord(
                                row,
                                part.partCode(),
                                word,
                                status(row, card, soon),
                                card,
                                entries.getOrDefault(word.text(), WordEntry.UNKNOWN)));
            }
        return saved;
    }

    /** Its own card, or one that was added by another way since. */
    private static VocabItem card(SavedWord row, Map<String, VocabItem> own) {
        return row.getItem() == null ? own.get(lower(row.getTerm())) : row.getItem();
    }

    /** Whether the learner may say here what the word means. */
    private static boolean choosable(SavedWordStatus status) {
        return status != SavedWordStatus.KNOWN_BEFORE;
    }

    private static SavedWordStatus status(SavedWord row, VocabItem card, boolean soon) {
        if (card != null)
            return row != null && row.getItem() != null
                    ? row.getStatus()
                    // Added by another way since.
                    : SavedWordStatus.KNOWN_BEFORE;
        if (row == null) return soon ? SavedWordStatus.WAITING : null;
        // Its card was deleted, so it needs a new one.
        return row.getStatus() == SavedWordStatus.WAITING
                ? SavedWordStatus.WAITING
                : SavedWordStatus.NEEDS_MEANING;
    }

    private static SavedWordResponse toWord(
            SavedWord row,
            String partCode,
            SubmittedAttempt.Word word,
            SavedWordStatus status,
            VocabItem card,
            WordEntry entry) {
        var deck = card == null ? null : card.getDeck();
        return new SavedWordResponse(
                row == null ? null : row.getId(),
                partCode,
                word.text(),
                word.sentence(),
                word.start(),
                status,
                card == null ? null : card.getMeaningVi(),
                card == null ? null : card.getPartOfSpeech(),
                card == null ? entry.ipa() : card.getIpa(),
                card != null && card.getSource() == VocabSource.AI,
                deck == null ? null : deck.getId(),
                deck == null ? null : deck.getTitle(),
                status == SavedWordStatus.READY && row.isNeedsCheck(),
                entry.senses().stream()
                        .map(sense ->
                                new SavedWordResponse.Sense(
                                        sense.partOfSpeech(),
                                        sense.meaningVi(),
                                        sense.fromDictionary()))
                        .toList());
    }

    private static AttemptWordsResponse.PartDeck toDeck(
            SubmittedAttempt.Part part,
            PartCards found,
            UUID savedDeckId,
            Set<String> own,
            Set<String> known) {
        var places = part.passage() == null ? null : new WordPlacePolicy(part.passage());
        var deck = found.deck();
        return new AttemptWordsResponse.PartDeck(
                part.partCode(),
                deck.getDeck().getId(),
                deck.getTitle(),
                found.cards().size(),
                known(found.cards(), known),
                savedDeckId,
                found.cards().stream()
                        .map(card -> {
                            var place =
                                    places == null
                                            ? null
                                            : places.find(card.getTerm(), card.getSourceSentence());
                            return new AttemptWordsResponse.Word(
                                    card.getId(),
                                    card.getTerm(),
                                    card.getMeaningVi(),
                                    card.getPartOfSpeech(),
                                    card.getIpa(),
                                    place == null ? null : place.start(),
                                    place == null ? null : place.end(),
                                    own.contains(lower(card.getTerm())),
                                    known.contains(lower(card.getTerm())));
                        })
                        .toList());
    }

    private static int known(List<SubmittedCard> cards, Set<String> known) {
        return (int) cards.stream().filter(card -> known.contains(lower(card.getTerm()))).count();
    }

    @Override
    public AttemptWordsResponse add(UUID actorId, UUID attemptId, AddAttemptWordsRequest request) {
        var attempt = practice.submitted(actorId, attemptId);
        limiter.check(WRITE_LIMIT, actorId);
        if (request.cardId() != null) addCard(attempt, request.cardId());
        else if (!onItsWay(attempt)) {
            try {
                transaction.executeWithoutResult(status -> collect(attempt));
            } catch (DataIntegrityViolationException e) {
                // Another click was faster, see uq_saved_word_place.
            }
        }
        return transaction.execute(status -> response(attempt));
    }

    private void addCard(SubmittedAttempt attempt, UUID cardId) {
        transaction.executeWithoutResult(status -> {
            var card =
                    shared(attempt).values().stream()
                            .flatMap(part -> part.cards().stream())
                            .filter(one -> one.getId().equals(cardId))
                            .findFirst()
                            .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
            var kept =
                    service.keepWord(attempt.userId(), mapper.toRequest(card), VocabSource.MANUAL);
            if (kept.item() == null) throw new ApiException(VocabularyError.DECK_FULL, null);
        });
    }

    @Override
    @Transactional
    public SavedWordResponse saveMeaning(UUID actorId, UUID wordId, SaveMeaningRequest request) {
        var word =
                words.findLockedByIdAndOwnerId(wordId, actorId)
                        .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
        limiter.check(WRITE_LIMIT, actorId);
        var entry =
                word.getItem() == null || choosable(word.getStatus())
                        ? dictionary.find(List.of(word.getTerm())).get(word.getTerm())
                        : WordEntry.UNKNOWN;
        if (word.getItem() != null) {
            var card = word.getItem();
            boolean same = request.meaningVi().equals(card.getMeaningVi());
            // The part of speech was as much of a guess as the meaning it came with.
            if (request.partOfSpeech() != null || word.isNeedsCheck() && !same)
                card.setPartOfSpeech(request.partOfSpeech());
            card.setMeaningVi(request.meaningVi());
            if (card.getSource() == VocabSource.AI) card.setSource(VocabSource.MANUAL);
        } else {
            var card = card(word, request.meaningVi(), request.partOfSpeech(), entry.ipa());
            // A term that no card takes, such as one with an invisible letter only.
            if (card == null) throw new ApiException(CommonError.INVALID_REQUEST, null);
            var kept = service.keepWord(actorId, card, VocabSource.MANUAL);
            if (kept.item() == null) throw new ApiException(VocabularyError.DECK_FULL, null);
            word.settle(kept);
        }
        word.check();
        return toWord(
                word,
                word.getPartCode(),
                new SubmittedAttempt.Word(word.getTerm(), word.getSentence(), word.getStart()),
                word.getStatus(),
                word.getItem(),
                choosable(word.getStatus()) ? entry : WordEntry.UNKNOWN);
    }

    @Override
    @Transactional(readOnly = true)
    public List<ReadingReturnResponse> returns(UUID actorId) {
        var now = Instant.now();
        var ripe =
                practice.latestParts(actorId).stream()
                        .filter(part -> ReadingReturnPolicy.ripe(part, now))
                        .toList();
        if (ripe.isEmpty()) return List.of();
        // shortcut: every shared deck of a part, ask for these parts only past a few thousand.
        var linked = submissions.findLinked();
        var open =
                content.publishedVersions(
                        linked.stream().map(DeckSubmission::getTestId).collect(Collectors.toSet()));
        Map<String, DeckSubmission> byPart = new HashMap<>();
        for (var deck : linked)
            byPart.putIfAbsent(open.get(deck.getTestId()) + deck.getPartCode(), deck);
        List<ReadingReturnResponse> returns = new ArrayList<>();
        for (var part : ripe) {
            var deck = byPart.get(part.openTestId() + part.partCode());
            if (deck != null) toReturn(actorId, part, deck).ifPresent(returns::add);
        }
        return returns;
    }

    private Optional<ReadingReturnResponse> toReturn(
            UUID actorId, LatestPart part, DeckSubmission deck) {
        var all = cards.findBySubmissionIdOrderById(deck.getId());
        var terms = all.stream().map(card -> lower(card.getTerm())).collect(Collectors.toSet());
        int known = known(all, items.findKnownTerms(actorId, terms));
        return ReadingReturnPolicy.known(known, all.size())
                ? Optional.of(
                        new ReadingReturnResponse(
                                part.openTestId(),
                                part.partCode(),
                                deck.getDeck().getId(),
                                known,
                                all.size(),
                                part.rawScore(),
                                part.maxScore(),
                                part.submittedAt()))
                : Optional.empty();
    }

    @Override
    public void enqueue(UUID attemptId) {
        boolean saved =
                practice.submitted(attemptId).stream()
                        .flatMap(attempt -> attempt.parts().stream())
                        .anyMatch(part -> !part.words().isEmpty());
        if (!saved) return;
        jobs.<WordMeaningJob>enqueue(
                JobIds.stable(WordMeaningJob.KIND, attemptId), job -> job.run(attemptId));
    }

    @Override
    @Transactional
    public void collect(UUID attemptId) {
        practice.submitted(attemptId).ifPresent(this::collect);
    }

    private void collect(SubmittedAttempt attempt) {
        var ownerId = attempt.userId();
        var before = rows(attempt.id()).keySet();
        var terms =
                attempt.parts().stream()
                        .flatMap(part -> part.words().stream())
                        .map(word -> lower(word.text()))
                        .collect(Collectors.toSet());
        if (terms.isEmpty()) return;
        var own = own(ownerId, terms);
        var shared = shared(attempt);
        List<SavedWord> added = new ArrayList<>();
        List<SavedWord> unknown = new ArrayList<>();
        for (var part : attempt.parts()) {
            var places = part.passage() == null ? null : new WordPlacePolicy(part.passage());
            for (var word : part.words()) {
                if (before.contains(new Spot(part.partCode(), word.start()))) continue;
                var row =
                        new SavedWord(
                                ownerId,
                                attempt.id(),
                                attempt.testId(),
                                part.partCode(),
                                word.text(),
                                word.sentence(),
                                word.start());
                added.add(row);
                var card = own.get(lower(word.text()));
                var same = card == null ? same(word, places, shared.get(part.partCode())) : null;
                if (card != null) row.settle(new KeptWord(card, true));
                else if (same != null)
                    row.settle(
                            service.keepWord(ownerId, mapper.toRequest(same), VocabSource.MANUAL));
                else unknown.add(row);
            }
        }
        var entries = dictionary.find(unknown.stream().map(SavedWord::getTerm).toList());
        for (var row : unknown) explain(row, entries.get(row.getTerm()));
        // At once, so that a second run fails here and not at the end.
        words.saveAllAndFlush(added);
    }

    /** Makes its card with the first meaning. Without one the word is left to the learner. */
    private void explain(SavedWord word, WordEntry entry) {
        if (entry.senses().isEmpty()) return;
        var first = entry.senses().getFirst();
        var card = card(word, first.meaningVi(), first.partOfSpeech(), entry.ipa());
        if (card == null) return;
        // MANUAL, because the version before knows no other source that fits.
        word.settle(service.keepWord(word.getOwnerId(), card, VocabSource.MANUAL));
        if (entry.senses().size() > 1) word.remind();
    }

    /** The card of the deck for exactly this word. One that only shares a word with it is not. */
    private static SubmittedCard same(
            SubmittedAttempt.Word word, WordPlacePolicy places, PartCards deck) {
        if (deck == null) return null;
        for (var card : deck.cards())
            if (lower(card.getTerm()).equals(lower(word.text().strip()))) return card;
        var marked = places == null ? null : places.widen(word.start(), word.text().length());
        if (marked == null) return null;
        return deck.cards().stream()
                .filter(card ->
                        marked.equals(places.find(card.getTerm(), card.getSourceSentence())))
                .findFirst()
                .orElse(null);
    }

    @Override
    @Transactional
    public Optional<WordWork> waiting(UUID attemptId) {
        var waiting = lockWaiting(attemptId);
        return waiting.isEmpty()
                ? Optional.empty()
                : Optional.of(
                        new WordWork(
                                waiting.getFirst().getOwnerId(),
                                waiting.stream().map(SavedWord::getId).toList(),
                                new WordWork.Input(
                                        waiting.stream()
                                                .map(word ->
                                                        new WordWork.Word(
                                                                word.getTerm(), word.getSentence()))
                                                .toList())));
    }

    @Override
    @Transactional
    public void settle(UUID attemptId, WordWork work, WordMeanings answer) {
        var waiting =
                lockWaiting(attemptId).stream()
                        .collect(Collectors.toMap(SavedWord::getId, Function.identity()));
        for (int i = 0; i < work.wordIds().size(); i++) {
            // The learner may have written the meaning meanwhile.
            var word = waiting.get(work.wordIds().get(i));
            if (word == null) continue;
            var meaning = answer.meanings().get(i);
            var card =
                    card(
                            word,
                            meaning.meaning(),
                            meaning.partOfSpeech(),
                            meaning.ipa() == null ? null : "/" + meaning.ipa() + "/");
            if (card == null) word.giveUp();
            else word.settle(service.keepWord(word.getOwnerId(), card, VocabSource.AI));
        }
    }

    @Override
    @Transactional
    public void giveUp(UUID attemptId) {
        lockWaiting(attemptId).forEach(SavedWord::giveUp);
    }

    private List<SavedWord> lockWaiting(UUID attemptId) {
        return words.findLockedByAttemptIdAndStatusOrderById(attemptId, SavedWordStatus.WAITING);
    }

    /** Null when it would not make a valid card. */
    private VocabItemRequest card(SavedWord word, String meaning, String partOfSpeech, String ipa) {
        var card =
                new VocabItemRequest(
                        word.getTerm(),
                        meaning,
                        partOfSpeech,
                        ipa,
                        null,
                        null,
                        null,
                        null,
                        null,
                        null,
                        null,
                        null,
                        word.getSentence(),
                        null);
        return validator.validate(card).isEmpty() ? card : null;
    }

    private Map<Spot, SavedWord> rows(UUID attemptId) {
        return words.findByAttemptId(attemptId).stream()
                .collect(
                        Collectors.toMap(
                                word -> new Spot(word.getPartCode(), word.getStart()),
                                Function.identity()));
    }

    /** The learner's cards by their word in lower case, the oldest of each. */
    private Map<String, VocabItem> own(UUID ownerId, Collection<String> terms) {
        return terms.isEmpty()
                ? Map.of()
                : items.findByTerms(ownerId, terms).stream()
                        .collect(
                                Collectors.toMap(
                                        item -> lower(item.getTerm()),
                                        Function.identity(),
                                        (oldest, newer) -> oldest));
    }

    /** The deck of each part, whichever version of the test it was made for. */
    private Map<String, PartCards> shared(SubmittedAttempt attempt) {
        var testId = attempt.testId();
        var versions =
                content.titles(List.of(testId)).isEmpty()
                        ? List.of(testId)
                        : content.versions(testId);
        Map<String, PartCards> shared = new HashMap<>();
        for (var deck : submissions.findLinkedTo(versions))
            // The one published last.
            shared.computeIfAbsent(
                    deck.getPartCode(),
                    part -> new PartCards(deck, cards.findBySubmissionIdOrderById(deck.getId())));
        shared.keySet()
                .retainAll(
                        attempt.parts().stream()
                                .map(SubmittedAttempt.Part::partCode)
                                .collect(Collectors.toSet()));
        return shared;
    }

    private boolean full(UUID ownerId) {
        return decks.findByOwnerIdAndSavedWordsTrue(ownerId)
                .filter(deck -> items.countByDeckId(deck.getId()) >= DeckServiceImpl.MAX_ITEMS)
                .isPresent();
    }

    private static boolean onItsWay(SubmittedAttempt attempt) {
        return attempt.submittedAt().isAfter(Instant.now().minus(ON_ITS_WAY));
    }

    private static String lower(String text) {
        return text.toLowerCase(Locale.ROOT);
    }
}
