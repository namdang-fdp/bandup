package com.bandup.modules.vocabulary.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.infrastructure.storage.UploadPolicy;
import com.bandup.modules.identity.api.IdentityApi;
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
import com.bandup.modules.vocabulary.dto.response.DeckReadingResponse;
import com.bandup.modules.vocabulary.dto.response.DeckResponse;
import com.bandup.modules.vocabulary.dto.response.DeckSummaryResponse;
import com.bandup.modules.vocabulary.dto.response.MatchRecordResponse;
import com.bandup.modules.vocabulary.dto.response.SharedDeckResponse;
import com.bandup.modules.vocabulary.dto.response.SharedDeckSummaryResponse;
import com.bandup.modules.vocabulary.dto.response.SharedWordResponse;
import com.bandup.modules.vocabulary.dto.response.VocabItemResponse;
import com.bandup.modules.vocabulary.entity.Deck;
import com.bandup.modules.vocabulary.entity.DeckCount;
import com.bandup.modules.vocabulary.entity.DeckCover;
import com.bandup.modules.vocabulary.entity.DeckSubmission;
import com.bandup.modules.vocabulary.entity.KeptWord;
import com.bandup.modules.vocabulary.entity.LevelCount;
import com.bandup.modules.vocabulary.entity.ReviewLog;
import com.bandup.modules.vocabulary.entity.SavedDeck;
import com.bandup.modules.vocabulary.entity.VocabItem;
import com.bandup.modules.vocabulary.enumType.DeckVisibility;
import com.bandup.modules.vocabulary.enumType.ReviewActivity;
import com.bandup.modules.vocabulary.enumType.ReviewDirection;
import com.bandup.modules.vocabulary.enumType.ReviewRating;
import com.bandup.modules.vocabulary.enumType.SubmissionStatus;
import com.bandup.modules.vocabulary.enumType.VocabSource;
import com.bandup.modules.vocabulary.enumType.WordLevel;
import com.bandup.modules.vocabulary.event.WordsReviewedEvent;
import com.bandup.modules.vocabulary.exception.VocabularyError;
import com.bandup.modules.vocabulary.mapper.DeckMapper;
import com.bandup.modules.vocabulary.policy.SchedulePolicy;
import com.bandup.modules.vocabulary.repository.DeckRepository;
import com.bandup.modules.vocabulary.repository.DeckSubmissionRepository;
import com.bandup.modules.vocabulary.repository.ReviewLogRepository;
import com.bandup.modules.vocabulary.repository.SubmittedCardRepository;
import com.bandup.modules.vocabulary.repository.VocabItemRepository;
import com.bandup.modules.vocabulary.service.DeckReadingService;
import com.bandup.modules.vocabulary.service.DeckService;
import com.bandup.modules.vocabulary.service.ReviewService;
import com.bandup.modules.vocabulary.service.WordSoundService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.Deque;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.BinaryOperator;
import java.util.function.Function;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class DeckServiceImpl implements DeckService {
    private static final RateLimit WRITE_LIMIT = new RateLimit("vocabulary-write", 60, 2000);
    private static final RateLimit UPLOAD_LIMIT = new RateLimit("vocabulary-cover-upload", 10, 100);
    private static final UploadPolicy COVER =
            new UploadPolicy(
                    "deck-cover", Set.of("image/png", "image/jpeg", "image/webp"), 5L << 20);
    private static final Duration READ_TTL = Duration.ofHours(1);
    private static final int MAX_DECKS = 100;
    private static final int MAX_FOUND_WORDS = 20;
    static final int MAX_ITEMS = 500;

    DeckRepository decks;
    WordSoundService sounds;
    VocabItemRepository items;
    DeckSubmissionRepository submissions;
    SubmittedCardRepository cards;
    ReviewLogRepository logs;
    ReviewService schedules;
    DeckReadingService readings;
    IdentityApi identity;
    DeckMapper mapper;
    RateLimiter limiter;
    ApplicationEventPublisher events;
    ObjectStorage storage;
    TransactionTemplate transaction;

    @Override
    @Transactional(readOnly = true)
    public Page<DeckSummaryResponse> list(UUID actorId, ListDecksRequest request) {
        var found =
                decks.findByOwnerIdAndTitleContainingIgnoreCaseOrderByIdDesc(
                        actorId, request.query(), PageRequest.of(request.page(), request.size()));
        var ids = found.map(Deck::getId).toList();
        var counts =
                items.countByDeck(ids).stream()
                        .collect(Collectors.toMap(DeckCount::deckId, Function.identity()));
        var covers =
                items.findCovers(ids).stream()
                        .collect(Collectors.toMap(DeckCover::deckId, DeckCover::term));
        var waiting =
                submissions.findByDeckIdIn(ids).stream()
                        .filter(copy -> copy.getStatus() == SubmissionStatus.IN_REVIEW)
                        .map(copy -> copy.getDeck().getId())
                        .collect(Collectors.toSet());
        return found.map(deck -> {
            var count = counts.getOrDefault(deck.getId(), new DeckCount(deck.getId(), 0, 0, null));
            return mapper.toSummary(
                    deck,
                    count.items(),
                    count.known(),
                    count.studiedAt(),
                    covers.get(deck.getId()),
                    waiting.contains(deck.getId()),
                    coverUrl(deck.getCoverObjectKey()));
        });
    }

    @Override
    @Transactional
    public DeckResponse create(UUID actorId, CreateDeckRequest request) {
        requireReading(request);
        return create(actorId, request, null);
    }

    /**
     * @param shared the shared deck it is a copy of, or null
     */
    private DeckResponse create(UUID actorId, CreateDeckRequest request, DeckSubmission shared) {
        limiter.check(WRITE_LIMIT, actorId);
        requireRoom(actorId);
        var deck = deck(actorId, request);
        if (shared != null) {
            deck.setCopiedFrom(shared.getDeck().getId());
            deck.setCoverObjectKey(shared.getCoverObjectKey());
            if (shared.getDeck().isReadingChosen())
                deck.choose(shared.getTestId(), shared.getPartCode());
        }
        // Flushed, so the reply has its creation time.
        decks.saveAndFlush(deck);
        var added = add(deck, request.items());
        return mapper.toResponse(
                deck,
                added,
                false,
                coverUrl(deck.getCoverObjectKey()),
                reading(deck),
                sounds.of(added));
    }

    private void requireReading(CreateDeckRequest request) {
        if (request.testId() != null && !readings.exists(request.testId(), request.partCode()))
            throw new ApiException(CommonError.INVALID_REQUEST, null);
    }

    private DeckReadingResponse reading(Deck deck) {
        return readings.reading(deck.getOwnerId(), deck.getTestId(), deck.getPartCode());
    }

    private void requireRoom(UUID actorId) {
        // shortcut: requests at the same moment can pass this together and end a few decks over the
        // limit, lock the owner once that matters.
        // Shared decks do not count: whoever fills the library needs more than a learner.
        if (decks.countByOwnerIdAndVisibilityAndSavedWordsFalse(actorId, DeckVisibility.PRIVATE)
                >= MAX_DECKS) throw new ApiException(VocabularyError.TOO_MANY_DECKS, null);
    }

    private static Deck deck(UUID ownerId, CreateDeckRequest request) {
        var deck = new Deck();
        deck.setOwnerId(ownerId);
        deck.setTitle(request.title());
        deck.setDescription(request.description());
        deck.setKind(request.kind());
        deck.setTopic(request.topic());
        deck.setShelf(request.shelf());
        deck.setSource(request.source());
        deck.link(request.testId(), request.partCode());
        return deck;
    }

    @Override
    @Transactional
    public void createFromIntake(
            UUID ownerId, boolean limited, UUID itemId, CreateDeckRequest request) {
        if (decks.existsByIntakeItemId(itemId)) return;
        requireReading(request);
        if (limited) requireRoom(ownerId);
        var deck = deck(ownerId, request);
        deck.setIntakeItemId(itemId);
        add(decks.saveAndFlush(deck), request.items());
    }

    @Override
    @Transactional(readOnly = true)
    public CreateDeckRequest toRequest(UUID ownerId, UUID deckId) {
        return decks.findByIdAndOwnerId(deckId, ownerId)
                .map(this::toRequest)
                .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
    }

    private CreateDeckRequest toRequest(Deck deck) {
        return mapper.toRequest(deck, items.findByDeckIdOrderById(deck.getId()));
    }

    @Override
    @Transactional
    public boolean replace(
            UUID ownerId, UUID deckId, CreateDeckRequest before, CreateDeckRequest data) {
        var deck = locked(ownerId, deckId);
        if (!toRequest(deck).equals(before)) return false;
        deck.setTitle(data.title());
        deck.setDescription(data.description());
        deck.setKind(data.kind());
        deck.setTopic(data.topic());
        deck.setShelf(data.shelf());
        if (data.testId() != null) {
            if (!data.testId().equals(deck.getTestId())
                    || !data.partCode().equals(deck.getPartCode())) requireReading(data);
            deck.link(data.testId(), data.partCode());
        } else if (!Objects.equals(data.source(), deck.getSource()) && !deck.isReadingChosen())
            // Another passage, which the job looks up. Otherwise what is left out stays linked.
            deck.link(null, null);
        deck.setSource(data.source());
        Map<String, Deque<VocabItem>> old =
                items.findByDeckIdOrderById(deckId).stream()
                        .collect(
                                Collectors.groupingBy(
                                        item -> item.getTerm().toLowerCase(Locale.ROOT),
                                        Collectors.toCollection(ArrayDeque::new)));
        List<VocabItemRequest> added = new ArrayList<>();
        for (var card : data.items()) {
            var same = old.get(card.term().toLowerCase(Locale.ROOT));
            if (same == null || same.isEmpty()) added.add(card);
            else fill(same.poll(), card);
        }
        // By id: the database takes their progress along, which is loaded here and not removed.
        items.deleteAllByIdInBatch(
                old.values().stream().flatMap(Collection::stream).map(VocabItem::getId).toList());
        add(deck, added);
        return true;
    }

    @Override
    @Transactional(readOnly = true)
    public DeckResponse get(UUID actorId, UUID deckId) {
        var deck =
                decks.findByIdAndOwnerId(deckId, actorId)
                        .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
        return response(deck);
    }

    @Override
    @Transactional
    public DeckResponse update(UUID actorId, UUID deckId, UpdateDeckRequest request) {
        var deck = locked(actorId, deckId);
        deck.setTitle(request.title());
        deck.setDescription(request.description());
        deck.setTopic(request.topic());
        // The web form shows neither, so saving it must not lose them.
        if (request.kind() != null) deck.setKind(request.kind());
        if (request.source() != null) deck.setSource(request.source());
        return response(deck);
    }

    @Override
    public void delete(UUID actorId, UUID deckId) {
        var covers = new HashSet<String>();
        transaction.executeWithoutResult(status -> {
            var deck = locked(actorId, deckId);
            covers.add(deck.getCoverObjectKey());
            covers.addAll(submissions.findCoverKeys(deckId));
            decks.delete(deck);
        });
        covers.forEach(this::deleteUnusedCover);
    }

    @Override
    @Transactional
    public List<VocabItemResponse> addItems(
            UUID actorId, UUID deckId, AddVocabItemsRequest request) {
        var deck = locked(actorId, deckId);
        limiter.check(WRITE_LIMIT, actorId);
        if (items.countByDeckId(deckId) + request.items().size() > MAX_ITEMS)
            throw new ApiException(VocabularyError.DECK_FULL, null);
        return responses(add(deck, request.items()));
    }

    @Override
    @Transactional
    public VocabItemResponse updateItem(
            UUID actorId, UUID deckId, UUID itemId, VocabItemRequest request) {
        var item = item(actorId, deckId, itemId);
        // What the learner wrote is no longer the word of AI.
        if (item.getSource() == VocabSource.AI && !request.meaningVi().equals(item.getMeaningVi()))
            item.setSource(VocabSource.MANUAL);
        var changed = fill(item, request);
        return mapper.toResponse(changed, sounds.of(List.of(changed)));
    }

    @Override
    @Transactional
    public void deleteItem(UUID actorId, UUID deckId, UUID itemId) {
        items.delete(item(actorId, deckId, itemId));
    }

    @Override
    @Transactional
    public List<VocabItemResponse> review(UUID actorId, UUID deckId, ReviewItemsRequest request) {
        // Before the lock on this deck, as it takes locks of its own.
        schedules.rebuild(actorId);
        locked(actorId, deckId);
        limiter.check(WRITE_LIMIT, actorId);
        if (!request.reviews().stream().allMatch(DeckServiceImpl::makesSense))
            throw new ApiException(CommonError.INVALID_REQUEST, null);
        var answered =
                request.reviews().stream()
                        .map(ReviewItemsRequest.Review::itemId)
                        .collect(Collectors.toSet());
        var wanted = new HashSet<>(answered);
        for (var review : request.reviews())
            if (review.confusedItemId() != null) wanted.add(review.confusedItemId());
        var found = items.findByDeckIdAndIdInOrderById(deckId, wanted);
        if (found.size() != wanted.size()) {
            found.forEach(item -> wanted.remove(item.getId()));
            throw new ApiException(VocabularyError.CARDS_GONE, Map.of("itemIds", wanted));
        }

        // The deck is locked, so no other request can be counting the same answers now.
        var counted =
                logs
                        .findByReviewStateInAndAnswerIdIn(
                                found.stream().flatMap(item -> item.getStates().stream()).toList(),
                                request.reviews().stream()
                                        .map(ReviewItemsRequest.Review::answerId)
                                        .toList())
                        .stream()
                        .map(log -> new Answer(log.getReviewState().getId(), log.getAnswerId()))
                        .collect(Collectors.toSet());
        var byId = found.stream().collect(Collectors.toMap(VocabItem::getId, Function.identity()));
        var now = Instant.now().truncatedTo(ChronoUnit.MICROS);
        List<WordsReviewedEvent.Answer> added = new ArrayList<>();
        for (var review : request.reviews()) {
            var item = byId.get(review.itemId());
            var state = item.state(review.direction());
            if (!counted.add(new Answer(state.getId(), review.answerId()))) continue;
            var answeredAt = answeredAt(review, item, now);
            var before = state.schedule();
            var after =
                    SchedulePolicy.next(
                            before,
                            review.activity(),
                            review.wasHeard(),
                            review.rating(),
                            answeredAt);
            state.moveTo(after, SchedulePolicy.VERSION);
            var log = new ReviewLog();
            log.setReviewState(state);
            log.setAnswerId(review.answerId());
            log.setActivity(review.activity());
            log.setRating(review.rating());
            log.setHeard(review.wasHeard());
            log.setTypedAnswer(review.typedAnswer());
            log.setConfusedItemId(review.confusedItemId());
            log.setDurationMs(review.durationMs());
            log.setReviewedAt(answeredAt);
            log.setScheduleVersion(SchedulePolicy.VERSION);
            log.setPredictedRecall(SchedulePolicy.recallAt(before, answeredAt));
            log.setStability(after.stability());
            log.setDifficulty(after.difficulty());
            log.setDueAt(after.dueAt());
            logs.save(log);
            added.add(
                    new WordsReviewedEvent.Answer(
                            review.answerId(),
                            item.getId(),
                            review.direction().name(),
                            review.activity().name(),
                            review.rating() != ReviewRating.AGAIN,
                            review.durationMs(),
                            answeredAt));
        }
        if (!added.isEmpty())
            events.publishEvent(new WordsReviewedEvent(UUID.randomUUID(), actorId, added));
        return responses(found.stream().filter(item -> answered.contains(item.getId())).toList());
    }

    @Override
    @Transactional
    public MatchRecordResponse saveMatchRecord(
            UUID actorId, UUID deckId, SaveMatchRecordRequest request) {
        var deck = locked(actorId, deckId);
        limiter.check(WRITE_LIMIT, actorId);
        if (deck.getMatchBestMs() == null || request.ms() < deck.getMatchBestMs())
            deck.setMatchBestMs(request.ms());
        return new MatchRecordResponse(deck.getMatchBestMs());
    }

    @Override
    public DeckCoverUploadResponse createCoverUpload(
            UUID actorId, CreateDeckCoverUploadRequest request) {
        limiter.check(UPLOAD_LIMIT, actorId);
        return mapper.toResponse(storage.presignUpload(COVER, actorId, request.contentType()));
    }

    @Override
    public DeckResponse saveCover(UUID actorId, UUID deckId, SaveDeckCoverRequest request) {
        if (decks.findByIdAndOwnerId(deckId, actorId).isEmpty())
            throw new ApiException(CommonError.NOT_FOUND, null);
        // Outside the transaction: copying a file can take seconds.
        String key = storage.promote(COVER, actorId, request.uploadKey()).key();
        try {
            return replaceCover(actorId, deckId, key);
        } catch (RuntimeException e) {
            deleteUnusedCover(key);
            throw e;
        }
    }

    @Override
    public DeckResponse deleteCover(UUID actorId, UUID deckId) {
        return replaceCover(actorId, deckId, null);
    }

    private DeckResponse replaceCover(UUID actorId, UUID deckId, String key) {
        var replaced = new AtomicReference<String>();
        var saved =
                transaction.execute(status -> {
                    var deck = locked(actorId, deckId);
                    replaced.set(deck.getCoverObjectKey());
                    deck.setCoverObjectKey(key);
                    return response(deck);
                });
        deleteUnusedCover(replaced.get());
        return saved;
    }

    /** After the commit, or a rollback could leave a deck without its file. */
    @Override
    public void deleteUnusedCover(String coverKey) {
        try {
            // shortcut: a copy made at this very moment can lose the file and falls back to the
            // drawn cover, lock the shared deck while copying if anyone ever notices.
            if (coverKey != null
                    && !decks.existsByCoverObjectKey(coverKey)
                    && !submissions.existsByCoverObjectKey(coverKey)) storage.delete(coverKey);
        } catch (RuntimeException e) {
            // The change already succeeded or failed on its own; an orphan only costs space.
            log.warn("Could not delete an unused deck cover: {}", e.getClass().getName());
        }
    }

    private List<VocabItemResponse> responses(List<VocabItem> cards) {
        var files = sounds.of(cards);
        return cards.stream().map(card -> mapper.toResponse(card, files)).toList();
    }

    private DeckResponse response(Deck deck) {
        var cards = items.findByDeckIdOrderById(deck.getId());
        return mapper.toResponse(
                deck,
                cards,
                submissions
                        .findByDeckIdAndStatus(deck.getId(), SubmissionStatus.IN_REVIEW)
                        .isPresent(),
                coverUrl(deck.getCoverObjectKey()),
                reading(deck),
                sounds.of(cards));
    }

    private String coverUrl(String key) {
        return key == null ? null : storage.presignRead(key, READ_TTL);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<SharedDeckSummaryResponse> listShared(
            UUID actorId, ListSharedDecksRequest request) {
        var page = PageRequest.of(request.page(), request.size());
        var found =
                request.kind() == null
                        ? submissions
                                .findByStatusAndTitleContainingIgnoreCaseOrderByPublishedAtDescIdDesc(
                                        SubmissionStatus.PUBLISHED, request.query(), page)
                        : submissions
                                .findByStatusAndKindAndTitleContainingIgnoreCaseOrderByPublishedAtDescIdDesc(
                                        SubmissionStatus.PUBLISHED,
                                        request.kind(),
                                        request.query(),
                                        page);
        var saved =
                decks
                        .findSaved(actorId, found.map(shared -> shared.getDeck().getId()).toList())
                        .stream()
                        .collect(Collectors.toMap(SavedDeck::sharedId, SavedDeck::deckId));
        var levels = levels(found.map(DeckSubmission::getId).toList());
        return found.map(shared ->
                mapper.toSharedSummary(
                        shared,
                        levels.get(shared.getId()),
                        coverUrl(shared.getCoverObjectKey()),
                        saved.get(shared.getDeck().getId())));
    }

    /** The level most cards of a submission have, the lower one of two that are even. */
    private Map<UUID, WordLevel> levels(Collection<UUID> submissionIds) {
        var most =
                Comparator.comparingLong(LevelCount::cards)
                        .thenComparing(LevelCount::level, Comparator.reverseOrder());
        return cards.countLevels(submissionIds).stream()
                .collect(
                        Collectors.groupingBy(
                                LevelCount::submissionId,
                                Collectors.collectingAndThen(
                                        Collectors.reducing(BinaryOperator.maxBy(most)),
                                        count -> count.orElseThrow().level())));
    }

    @Override
    @Transactional(readOnly = true)
    public List<SharedWordResponse> findSharedWords(FindSharedWordsRequest request) {
        // shortcut: reads every shared card, add a trigram index once there are many thousands.
        return cards
                .findSharedWith(request.query().toLowerCase(Locale.ROOT), Limit.of(MAX_FOUND_WORDS))
                .stream()
                .map(mapper::toResponse)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public SharedDeckResponse getShared(UUID actorId, UUID deckId) {
        var shared = shared(deckId);
        return mapper.toShared(
                shared,
                cards.findBySubmissionIdOrderById(shared.getId()),
                coverUrl(shared.getCoverObjectKey()),
                readings.reading(actorId, shared.getTestId(), shared.getPartCode()));
    }

    @Override
    @Transactional
    public DeckResponse copyShared(UUID actorId, UUID deckId) {
        var shared = shared(deckId);
        return create(
                actorId,
                new CreateDeckRequest(
                        shared.getTitle(),
                        shared.getDescription(),
                        shared.getKind(),
                        shared.getTopic(),
                        // Only what is made for the library has a place there.
                        null,
                        shared.getSource(),
                        shared.getTestId(),
                        shared.getPartCode(),
                        cards.findBySubmissionIdOrderById(shared.getId()).stream()
                                .map(mapper::toRequest)
                                .toList()),
                shared);
    }

    @Override
    @Transactional
    public KeptWord keepWord(UUID ownerId, VocabItemRequest card, VocabSource source) {
        var before = own(ownerId, card);
        if (before != null) return before;
        decks.addSavedWords(ownerId, savedWordsTitle(ownerId));
        var deck = decks.findLockedByOwnerIdAndSavedWordsTrue(ownerId).orElseThrow();
        // Behind the lock: another click may have been faster.
        before = own(ownerId, card);
        if (before != null) return before;
        if (items.countByDeckId(deck.getId()) >= MAX_ITEMS) return new KeptWord(null, false);
        var item = fill(new VocabItem(deck), card);
        item.setSource(source);
        return new KeptWord(items.saveAndFlush(item), false);
    }

    private KeptWord own(UUID ownerId, VocabItemRequest card) {
        return items.findByTerms(ownerId, List.of(card.term().toLowerCase(Locale.ROOT))).stream()
                .findFirst()
                .map(item -> new KeptWord(item, true))
                .orElse(null);
    }

    private String savedWordsTitle(UUID ownerId) {
        return identity.explanationLocale(ownerId).equals("en") ? "Words I saved" : "Từ tôi đã lưu";
    }

    private DeckSubmission shared(UUID deckId) {
        return submissions
                .findByDeckIdAndStatus(deckId, SubmissionStatus.PUBLISHED)
                .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
    }

    /** An answer that was counted, in one direction of one card. */
    private record Answer(UUID stateId, UUID answerId) {}

    /** The details fit the way the answer was given, so the history can be trusted later. */
    private static boolean makesSense(ReviewItemsRequest.Review review) {
        if (review.typedAnswer() != null
                && review.activity() != ReviewActivity.TYPING
                && review.activity() != ReviewActivity.CLOZE) return false;
        if (review.wasHeard()
                && (review.activity() != ReviewActivity.TYPING
                        || review.direction() != ReviewDirection.VI_EN
                        || review.rating() == ReviewRating.EASY)) return false;
        return review.confusedItemId() == null
                || review.activity() == ReviewActivity.CHOICE
                        && review.rating() == ReviewRating.AGAIN
                        && !review.confusedItemId().equals(review.itemId());
    }

    /** The learner's clock may be wrong: an answer lies between adding the card and now. */
    private static Instant answeredAt(
            ReviewItemsRequest.Review review, VocabItem item, Instant now) {
        var at = review.answeredAt();
        if (at == null || at.isAfter(now)) return now;
        return at.isBefore(item.getCreatedAt())
                ? item.getCreatedAt()
                : at.truncatedTo(ChronoUnit.MICROS);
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
        item.setWordFamily(request.wordFamily());
        item.setSynonyms(request.synonyms());
        item.setAntonyms(request.antonyms());
        item.setLevel(request.level());
        item.setTopic(request.topic());
        item.setSourceSentence(request.sourceSentence());
        item.setSourceRef(request.sourceRef());
        return item;
    }

    /** Every write to a deck starts here: the row lock makes them take turns. */
    private Deck locked(UUID actorId, UUID deckId) {
        return decks.findLockedByIdAndOwnerId(deckId, actorId)
                .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
    }
}
