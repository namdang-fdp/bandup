package com.bandup.modules.vocabulary.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.infrastructure.ratelimit.RateLimit;
import com.bandup.infrastructure.ratelimit.RateLimiter;
import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.modules.content.api.ContentApi;
import com.bandup.modules.identity.api.IdentityApi;
import com.bandup.modules.intake.api.IntakeApi;
import com.bandup.modules.vocabulary.dto.request.CreateDeckRequest;
import com.bandup.modules.vocabulary.dto.request.ListSubmittedDecksRequest;
import com.bandup.modules.vocabulary.dto.response.DeckReviewResponse;
import com.bandup.modules.vocabulary.dto.response.SubmittedDeckResponse;
import com.bandup.modules.vocabulary.dto.response.WaitingDeckResponse;
import com.bandup.modules.vocabulary.entity.Deck;
import com.bandup.modules.vocabulary.entity.DeckCopy;
import com.bandup.modules.vocabulary.entity.DeckReview;
import com.bandup.modules.vocabulary.entity.DeckSubmission;
import com.bandup.modules.vocabulary.entity.SubmittedCard;
import com.bandup.modules.vocabulary.enumType.DeckReviewAction;
import com.bandup.modules.vocabulary.enumType.DeckVisibility;
import com.bandup.modules.vocabulary.enumType.SubmissionStatus;
import com.bandup.modules.vocabulary.event.DeckArchivedEvent;
import com.bandup.modules.vocabulary.event.DeckPublishedEvent;
import com.bandup.modules.vocabulary.event.DeckReturnedEvent;
import com.bandup.modules.vocabulary.exception.VocabularyError;
import com.bandup.modules.vocabulary.mapper.DeckMapper;
import com.bandup.modules.vocabulary.repository.DeckRepository;
import com.bandup.modules.vocabulary.repository.DeckReviewRepository;
import com.bandup.modules.vocabulary.repository.DeckSubmissionRepository;
import com.bandup.modules.vocabulary.repository.SubmittedCardRepository;
import com.bandup.modules.vocabulary.repository.VocabItemRepository;
import com.bandup.modules.vocabulary.service.DeckReviewService;
import com.bandup.modules.vocabulary.service.DeckService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.util.Collection;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Supplier;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class DeckReviewServiceImpl implements DeckReviewService {
    /** Each one is work for a reviewer, and stores the whole deck again. */
    private static final RateLimit SUBMIT_LIMIT = new RateLimit("vocabulary-deck-submit", 10, 50);

    private static final Duration READ_TTL = Duration.ofHours(1);
    private static final Limit COPIES = Limit.of(3);
    private static final UUID NONE = new UUID(0, 0);

    DeckRepository decks;
    VocabItemRepository items;
    DeckSubmissionRepository submissions;
    SubmittedCardRepository cards;
    DeckReviewRepository reviews;
    DeckService covers;
    IdentityApi identity;
    IntakeApi intake;
    ContentApi content;
    ObjectStorage storage;
    RateLimiter limiter;
    ApplicationEventPublisher events;
    TransactionTemplate transaction;
    DeckMapper mapper;

    @Override
    @Transactional
    public DeckReviewResponse submit(UUID ownerId, UUID deckId) {
        var deck = locked(ownerId, deckId);
        if (waiting(deckId) != null) throw new ApiException(VocabularyError.DECK_IN_REVIEW, null);
        limiter.check(SUBMIT_LIMIT, ownerId);
        return mapper.toResponse(send(deck, ownerId), null);
    }

    @Override
    @Transactional
    public void submitFromIntake(UUID ownerId, UUID deckId) {
        var deck = locked(ownerId, deckId);
        if (submissions.findByDeckIdIn(List.of(deckId)).isEmpty()) send(deck, ownerId);
    }

    private DeckReview send(Deck deck, UUID ownerId) {
        var deckId = deck.getId();
        var words = items.findByDeckIdOrderById(deckId);
        if (words.isEmpty()) throw new ApiException(VocabularyError.DECK_EMPTY, null);
        int number = reviews.countByDeckIdAndAction(deckId, DeckReviewAction.SUBMIT) + 1;
        var copy = submissions.save(new DeckSubmission(deck, number, words));
        cards.saveAll(words.stream().map(word -> new SubmittedCard(copy, word)).toList());
        return record(deckId, DeckReviewAction.SUBMIT, ownerId, null);
    }

    @Override
    public boolean replace(
            UUID ownerId, UUID deckId, CreateDeckRequest before, CreateDeckRequest data) {
        return dropping(() -> {
            var deck = locked(ownerId, deckId);
            if (!covers.replace(ownerId, deckId, before, data)) return new Dropped<>(false, null);
            var copy = waiting(deckId);
            if (copy == null) return new Dropped<>(true, null);
            submissions.deleteNow(copy.getId());
            record(deckId, DeckReviewAction.WITHDRAW, ownerId, null);
            send(deck, ownerId);
            return new Dropped<>(true, copy.getCoverObjectKey());
        });
    }

    @Override
    public DeckReviewResponse withdraw(UUID ownerId, UUID deckId) {
        return dropping(() -> {
            locked(ownerId, deckId);
            var copy = waiting(deckId);
            if (copy == null) throw new ApiException(VocabularyError.DECK_NOT_IN_REVIEW, null);
            submissions.deleteNow(copy.getId());
            var step = record(deckId, DeckReviewAction.WITHDRAW, ownerId, null);
            return new Dropped<>(mapper.toResponse(step, null), copy.getCoverObjectKey());
        });
    }

    @Override
    @Transactional
    public void unshare(UUID ownerId, UUID deckId) {
        archive(locked(ownerId, deckId), ownerId, null, null);
    }

    @Override
    @Transactional(readOnly = true)
    public List<DeckReviewResponse> myHistory(UUID ownerId, UUID deckId) {
        if (decks.findByIdAndOwnerId(deckId, ownerId).isEmpty()) throw notFound();
        return reviews.findByDeckIdOrderById(deckId).stream()
                .map(step -> mapper.toResponse(step, null))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public Page<WaitingDeckResponse> waiting(UUID actorId, ListSubmittedDecksRequest request) {
        var found =
                submissions.findByStatusOrderById(
                        SubmissionStatus.IN_REVIEW, PageRequest.of(request.page(), request.size()));
        var names =
                identity.displayNames(found.map(copy -> copy.getDeck().getOwnerId()).getContent());
        var sent =
                intake.packagesOf(
                        found.stream()
                                .map(copy -> copy.getDeck().getIntakeItemId())
                                .filter(Objects::nonNull)
                                .toList());
        return found.map(copy -> {
            var deck = copy.getDeck();
            return mapper.toWaiting(
                    copy,
                    names.get(deck.getOwnerId()),
                    deck.getOwnerId().equals(actorId),
                    deck.getIntakeItemId() == null ? null : sent.get(deck.getIntakeItemId()),
                    coverUrl(copy));
        });
    }

    @Override
    @Transactional(readOnly = true)
    public SubmittedDeckResponse getSubmitted(UUID actorId, UUID deckId) {
        var all = submissions.findByDeckIdIn(List.of(deckId));
        var copy =
                all.stream()
                        .filter(one -> one.getStatus() == SubmissionStatus.IN_REVIEW)
                        .findFirst()
                        .or(() -> all.stream().findFirst())
                        .orElseThrow(DeckReviewServiceImpl::notFound);
        var words = cards.findBySubmissionIdOrderById(copy.getId());
        var terms = lower(words.stream().map(SubmittedCard::getTerm).toList());
        var steps = reviews.findByDeckIdOrderById(deckId);
        var ownerId = copy.getDeck().getOwnerId();
        var people = steps.stream().map(DeckReview::getActorId).collect(Collectors.toSet());
        people.add(ownerId);
        var names = identity.displayNames(people);
        return new SubmittedDeckResponse(
                deckId,
                copy.getId(),
                copy.getStatus(),
                all.stream().anyMatch(one -> one.getStatus() == SubmissionStatus.PUBLISHED),
                copy.getTitle(),
                copy.getDescription(),
                copy.getKind(),
                copy.getTopic(),
                copy.getShelf(),
                copy.getSource(),
                copy.getTestId(),
                copy.getTestId() == null
                        ? null
                        : content.titles(List.of(copy.getTestId())).get(copy.getTestId()),
                copy.getPartCode(),
                coverUrl(copy),
                names.get(ownerId),
                ownerId.equals(actorId),
                copy.getCreatedAt(),
                findCopies(terms, deckId).stream()
                        .map(other ->
                                new SubmittedDeckResponse.Copy(
                                        other.deckId(), other.title(), other.same(), terms.size()))
                        .toList(),
                mapper.toCards(words),
                steps.stream()
                        .map(step -> mapper.toResponse(step, names.get(step.getActorId())))
                        .toList());
    }

    @Override
    public void publish(
            UUID actorId, boolean ownAllowed, UUID deckId, UUID submissionId, UUID packageId) {
        dropping(() -> {
            var deck = locked(deckId);
            var copy = requireWaiting(deckId, submissionId);
            if (!ownAllowed && deck.getOwnerId().equals(actorId))
                throw new ApiException(VocabularyError.OWN_DECK, null);
            var before = decided(deckId);
            if (before != null) submissions.deleteNow(before.getId());
            copy.publish();
            deck.setVisibility(DeckVisibility.PUBLIC);
            var step = record(deckId, DeckReviewAction.PUBLISH, actorId, null);
            events.publishEvent(
                    new DeckPublishedEvent(
                            step.getId(),
                            deckId,
                            deck.getOwnerId(),
                            copy.getTitle(),
                            deck.getOwnerId().equals(actorId),
                            step.getCreatedAt(),
                            packageId));
            return new Dropped<>(null, before == null ? null : before.getCoverObjectKey());
        });
    }

    @Override
    public void giveBack(
            UUID actorId, UUID deckId, UUID submissionId, String note, UUID packageId) {
        dropping(() -> {
            var deck = locked(deckId);
            var copy = requireWaiting(deckId, submissionId);
            submissions.deleteNow(copy.getId());
            var step = record(deckId, DeckReviewAction.REQUEST_CHANGES, actorId, note);
            events.publishEvent(
                    new DeckReturnedEvent(
                            step.getId(),
                            deckId,
                            deck.getOwnerId(),
                            copy.getTitle(),
                            note,
                            deck.getOwnerId().equals(actorId),
                            step.getCreatedAt(),
                            packageId));
            return new Dropped<>(null, copy.getCoverObjectKey());
        });
    }

    @Override
    @Transactional
    public void archive(UUID actorId, UUID deckId, String note, UUID packageId) {
        archive(locked(deckId), actorId, note, packageId);
    }

    /** The copy stays, so that reviewers can still read what was reported. */
    private void archive(Deck deck, UUID actorId, String note, UUID packageId) {
        var copy = decided(deck.getId());
        if (copy == null || copy.getStatus() != SubmissionStatus.PUBLISHED)
            throw new ApiException(VocabularyError.DECK_NOT_SHARED, null);
        copy.archive();
        deck.setVisibility(DeckVisibility.PRIVATE);
        var step = record(deck.getId(), DeckReviewAction.ARCHIVE, actorId, note);
        events.publishEvent(
                new DeckArchivedEvent(
                        step.getId(),
                        deck.getId(),
                        deck.getOwnerId(),
                        copy.getTitle(),
                        note,
                        deck.getOwnerId().equals(actorId),
                        step.getCreatedAt(),
                        packageId));
    }

    @Override
    @Transactional(readOnly = true)
    public List<DeckCopy> findCopies(Collection<String> terms, UUID except) {
        var words = lower(terms);
        return words.isEmpty()
                ? List.of()
                : submissions.findCopies(
                        words, words.size(), except == null ? NONE : except, COPIES);
    }

    @Override
    @Transactional(readOnly = true)
    public List<DeckCopy> findOwnCopies(
            Collection<String> terms, UUID ownerId, Collection<UUID> exceptItems) {
        var words = lower(terms);
        return words.isEmpty()
                ? List.of()
                : items.findCopies(words, words.size(), ownerId, exceptItems, COPIES);
    }

    /** The same word in two spellings of upper case counts once. */
    static Collection<String> lower(Collection<String> terms) {
        return terms.stream()
                .map(term -> term.toLowerCase(Locale.ROOT))
                .collect(Collectors.toSet());
    }

    /**
     * @param coverKey a picture that may have lost its last user
     */
    private record Dropped<T>(T result, String coverKey) {}

    /** One transaction, then the picture, or a rollback could leave a deck without its file. */
    private <T> T dropping(Supplier<Dropped<T>> change) {
        var done = transaction.execute(status -> change.get());
        covers.deleteUnusedCover(done.coverKey());
        return done.result();
    }

    private DeckSubmission waiting(UUID deckId) {
        return submissions.findByDeckIdAndStatus(deckId, SubmissionStatus.IN_REVIEW).orElse(null);
    }

    private DeckSubmission requireWaiting(UUID deckId, UUID submissionId) {
        var copy = waiting(deckId);
        if (copy == null) throw new ApiException(VocabularyError.DECK_NOT_IN_REVIEW, null);
        if (!copy.getId().equals(submissionId))
            throw new ApiException(VocabularyError.DECK_OUTDATED, null);
        return copy;
    }

    /** What is public now, or was. */
    private DeckSubmission decided(UUID deckId) {
        return submissions.findByDeckIdIn(List.of(deckId)).stream()
                .filter(copy -> copy.getStatus() != SubmissionStatus.IN_REVIEW)
                .findFirst()
                .orElse(null);
    }

    private DeckReview record(UUID deckId, DeckReviewAction action, UUID actorId, String note) {
        // Flushed, so the response carries the time the database keeps.
        return reviews.saveAndFlush(new DeckReview(deckId, action, actorId, note));
    }

    private String coverUrl(DeckSubmission copy) {
        String key = copy.getCoverObjectKey();
        return key == null ? null : storage.presignRead(key, READ_TTL);
    }

    /** Every decision starts here: the row lock makes owner and reviewers take turns. */
    private Deck locked(UUID deckId) {
        return decks.findLockedById(deckId)
                .filter(deck -> !submissions.findByDeckIdIn(List.of(deckId)).isEmpty())
                .orElseThrow(DeckReviewServiceImpl::notFound);
    }

    private Deck locked(UUID ownerId, UUID deckId) {
        return decks.findLockedByIdAndOwnerId(deckId, ownerId)
                .orElseThrow(DeckReviewServiceImpl::notFound);
    }

    private static ApiException notFound() {
        return new ApiException(CommonError.NOT_FOUND, null);
    }
}
