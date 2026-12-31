package com.bandup.modules.vocabulary.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.modules.intake.api.IntakeEditor;
import com.bandup.modules.intake.api.dto.IntakeActor;
import com.bandup.modules.intake.api.dto.IntakeCheck;
import com.bandup.modules.intake.api.dto.IntakeContent;
import com.bandup.modules.intake.api.dto.IntakeFinding;
import com.bandup.modules.intake.api.dto.IntakeUpload;
import com.bandup.modules.vocabulary.dto.request.CreateDeckRequest;
import com.bandup.modules.vocabulary.dto.request.VocabItemRequest;
import com.bandup.modules.vocabulary.entity.Deck;
import com.bandup.modules.vocabulary.entity.DeckCopy;
import com.bandup.modules.vocabulary.entity.DeckReview;
import com.bandup.modules.vocabulary.entity.DeckSubmission;
import com.bandup.modules.vocabulary.entity.SubmittedCard;
import com.bandup.modules.vocabulary.enumType.DeckKind;
import com.bandup.modules.vocabulary.enumType.DeckReviewAction;
import com.bandup.modules.vocabulary.enumType.DeckTopic;
import com.bandup.modules.vocabulary.enumType.SubmissionStatus;
import com.bandup.modules.vocabulary.enumType.WordLevel;
import com.bandup.modules.vocabulary.exception.VocabularyError;
import com.bandup.modules.vocabulary.repository.DeckRepository;
import com.bandup.modules.vocabulary.repository.DeckReviewRepository;
import com.bandup.modules.vocabulary.repository.DeckSubmissionRepository;
import com.bandup.modules.vocabulary.repository.SubmittedCardRepository;
import com.bandup.modules.vocabulary.service.DeckReadingService;
import com.bandup.modules.vocabulary.service.DeckReviewService;
import com.bandup.modules.vocabulary.service.DeckService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

/** Decks at the gate: the decks and the review of the web, reached with the id of an item. */
@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class DeckIntakeServiceImpl implements IntakeEditor<CreateDeckRequest> {
    /** What learners see now counts most, and what is over counts least. */
    private static final List<SubmissionStatus> FIRST =
            List.of(
                    SubmissionStatus.PUBLISHED,
                    SubmissionStatus.IN_REVIEW,
                    SubmissionStatus.ARCHIVED);

    DeckService service;
    DeckReviewService reviews;
    DeckReadingService readings;
    DeckRepository decks;
    DeckSubmissionRepository submissions;
    DeckReviewRepository steps;
    SubmittedCardRepository cards;

    @Override
    public String type() {
        return "DECK";
    }

    @Override
    public Class<CreateDeckRequest> dataType() {
        return CreateDeckRequest.class;
    }

    @Override
    public CreateDeckRequest example() {
        return new CreateDeckRequest(
                "Travel by train",
                "Từ hay gặp khi đi tàu",
                DeckKind.READING,
                DeckTopic.TRAVEL,
                null,
                "Written for this example",
                null,
                null,
                List.of(
                        new VocabItemRequest(
                                "platform",
                                "sân ga",
                                "noun",
                                "/ˈplætfɔːm/",
                                "The train leaves from platform two.",
                                "Tàu chạy từ sân ga số hai.",
                                List.of("railway platform"),
                                List.of(),
                                List.of(),
                                List.of(),
                                WordLevel.A2,
                                "Travel",
                                null,
                                null),
                        new VocabItemRequest(
                                "delay",
                                "sự chậm trễ",
                                "noun",
                                "/dɪˈleɪ/",
                                "There is a delay of ten minutes.",
                                "Tàu bị chậm mười phút.",
                                List.of("a long delay", "without delay"),
                                List.of("delayed"),
                                List.of("hold-up"),
                                List.of(),
                                WordLevel.B1,
                                "Travel",
                                "We are sorry for the delay to your train.",
                                "Written for this example")));
    }

    @Override
    public String sendPermission() {
        return "content:write";
    }

    @Override
    public String publishPermission() {
        return "content:publish";
    }

    @Override
    public List<List<IntakeFinding>> check(IntakeCheck check, List<CreateDeckRequest> items) {
        var words =
                items.stream()
                        .map(deck ->
                                DeckReviewServiceImpl.lower(
                                        deck.items().stream().map(VocabItemRequest::term).toList()))
                        .toList();
        var findings = new ArrayList<List<IntakeFinding>>();
        for (int i = 0; i < items.size(); i++) {
            var deck = items.get(i);
            var own = words.get(i);
            var found = new ArrayList<IntakeFinding>();
            findings.add(found);
            if (deck.testId() != null && !readings.exists(deck.testId(), deck.partCode()))
                found.add(finding(true, "UNKNOWN_READING", deck.partCode(), null));
            if (own.isEmpty()) {
                if (check.submit())
                    found.add(finding(true, VocabularyError.DECK_EMPTY.name(), null, null));
                continue;
            }
            for (var term : repeated(deck)) found.add(finding(false, "DUPLICATE_TERM", term, null));
            var copies = reviews.findCopies(own, null);
            copies.forEach(copy -> found.add(finding("DUPLICATE", copy, own.size())));
            if (check.ownerId() != null)
                reviews.findOwnCopies(own, check.ownerId(), check.itemIds()).stream()
                        // The shared one says it already.
                        .filter(mine ->
                                copies.stream()
                                        .noneMatch(copy -> copy.deckId().equals(mine.deckId())))
                        .forEach(mine -> found.add(finding("DUPLICATE_OWN", mine, own.size())));
            for (int j = 0; j < i; j++) {
                long same = own.stream().filter(words.get(j)::contains).count();
                if (same * 2 > own.size())
                    found.add(
                            finding(
                                    false,
                                    "DUPLICATE_IN_PACKAGE",
                                    same + "/" + own.size() + " · " + items.get(j).title(),
                                    null));
            }
        }
        return findings;
    }

    private static List<String> repeated(CreateDeckRequest deck) {
        return deck.items().stream()
                .collect(
                        Collectors.groupingBy(
                                item -> DeckReviewServiceImpl.lower(List.of(item.term())),
                                LinkedHashMap::new,
                                Collectors.toList()))
                .values()
                .stream()
                .filter(same -> same.size() > 1)
                .map(same -> same.getFirst().term())
                .toList();
    }

    private static IntakeFinding finding(String code, DeckCopy copy, int total) {
        return finding(
                false, code, copy.same() + "/" + total + " · " + copy.title(), copy.deckId());
    }

    private static IntakeFinding finding(
            boolean blocking, String code, String text, UUID contentId) {
        return new IntakeFinding(blocking, code, null, null, null, text, contentId);
    }

    @Override
    public void create(UUID senderId, boolean limited, UUID itemId, CreateDeckRequest data) {
        service.createFromIntake(senderId, limited, itemId, data);
    }

    @Override
    public CreateDeckRequest read(UUID senderId, UUID itemId) {
        return service.toRequest(senderId, current(itemId).getId());
    }

    @Override
    public boolean replace(
            UUID senderId,
            boolean limited,
            UUID itemId,
            CreateDeckRequest before,
            CreateDeckRequest data) {
        return reviews.replace(senderId, current(itemId).getId(), before, data);
    }

    @Override
    public void delete(UUID senderId, UUID itemId) {
        service.delete(senderId, current(itemId).getId());
    }

    @Override
    public void submit(UUID senderId, boolean limited, UUID itemId) {
        reviews.submitFromIntake(senderId, current(itemId).getId());
    }

    @Override
    public Map<UUID, IntakeContent> contents(Collection<UUID> itemIds) {
        var found = decks.findByIntakeItemIdIn(itemIds);
        var copies =
                submissions.findByDeckIdIn(found.stream().map(Deck::getId).toList()).stream()
                        .sorted(Comparator.comparing(copy -> FIRST.indexOf(copy.getStatus())))
                        .collect(
                                Collectors.toMap(
                                        copy -> copy.getDeck().getId(),
                                        copy -> copy,
                                        (first, second) -> first));
        // The number of a copy that was given back or withdrawn, or the deck would look edited.
        var sent =
                steps
                        .findByDeckIdInAndAction(
                                found.stream()
                                        .map(Deck::getId)
                                        .filter(id -> !copies.containsKey(id))
                                        .toList(),
                                DeckReviewAction.SUBMIT)
                        .stream()
                        .collect(
                                Collectors.groupingBy(
                                        DeckReview::getDeckId, Collectors.counting()));
        return found.stream()
                .collect(
                        Collectors.toMap(
                                Deck::getIntakeItemId,
                                deck ->
                                        content(
                                                deck,
                                                copies.get(deck.getId()),
                                                sent.getOrDefault(deck.getId(), 0L).intValue())));
    }

    /** The copy that was sent is what counts: its owner goes on editing the deck itself. */
    private static IntakeContent content(Deck deck, DeckSubmission copy, int sent) {
        if (copy == null)
            return new IntakeContent(deck.getId(), deck.getTitle(), "DRAFT", null, sent);
        return new IntakeContent(
                deck.getId(),
                copy.getTitle(),
                copy.getStatus().name(),
                copy.getStatus() == SubmissionStatus.IN_REVIEW ? copy.getId() : null,
                copy.getNumber());
    }

    @Override
    public List<IntakeFinding> recheck(UUID itemId) {
        var deckId = current(itemId).getId();
        var copy = submissions.findByDeckIdAndStatus(deckId, SubmissionStatus.IN_REVIEW);
        if (copy.isEmpty()) return List.of();
        var words =
                DeckReviewServiceImpl.lower(
                        cards.findBySubmissionIdOrderById(copy.get().getId()).stream()
                                .map(SubmittedCard::getTerm)
                                .toList());
        return reviews.findCopies(words, deckId).stream()
                .map(other -> finding("DUPLICATE", other, words.size()))
                .toList();
    }

    @Override
    public void publish(IntakeActor actor, UUID packageId, UUID itemId, UUID revision) {
        reviews.publish(
                actor.id(), actor.ownAllowed(), current(itemId).getId(), revision, packageId);
    }

    @Override
    public void giveBack(
            IntakeActor actor, UUID packageId, UUID itemId, UUID revision, String note) {
        reviews.giveBack(actor.id(), current(itemId).getId(), revision, note, packageId);
    }

    @Override
    public void retract(IntakeActor actor, UUID packageId, UUID itemId, String note) {
        reviews.archive(actor.id(), current(itemId).getId(), note, packageId);
    }

    /** Pictures are added on the web. */
    @Override
    public IntakeUpload upload(UUID senderId, boolean bulk, String kind, String contentType) {
        throw new ApiException(CommonError.INVALID_REQUEST, null);
    }

    private Deck current(UUID itemId) {
        return decks.findByIntakeItemIdIn(List.of(itemId)).stream()
                .findFirst()
                .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
    }
}
