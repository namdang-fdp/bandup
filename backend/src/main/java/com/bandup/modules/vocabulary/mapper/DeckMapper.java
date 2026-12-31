package com.bandup.modules.vocabulary.mapper;

import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.modules.intake.api.dto.IntakePackageRef;
import com.bandup.modules.vocabulary.dto.request.CreateDeckRequest;
import com.bandup.modules.vocabulary.dto.request.VocabItemRequest;
import com.bandup.modules.vocabulary.dto.response.DeckCoverUploadResponse;
import com.bandup.modules.vocabulary.dto.response.DeckFlagResponse;
import com.bandup.modules.vocabulary.dto.response.DeckReadingResponse;
import com.bandup.modules.vocabulary.dto.response.DeckResponse;
import com.bandup.modules.vocabulary.dto.response.DeckReviewResponse;
import com.bandup.modules.vocabulary.dto.response.DeckSummaryResponse;
import com.bandup.modules.vocabulary.dto.response.SharedDeckResponse;
import com.bandup.modules.vocabulary.dto.response.SharedDeckSummaryResponse;
import com.bandup.modules.vocabulary.dto.response.SharedWordResponse;
import com.bandup.modules.vocabulary.dto.response.VocabItemResponse;
import com.bandup.modules.vocabulary.dto.response.WaitingDeckResponse;
import com.bandup.modules.vocabulary.entity.Deck;
import com.bandup.modules.vocabulary.entity.DeckReview;
import com.bandup.modules.vocabulary.entity.DeckSubmission;
import com.bandup.modules.vocabulary.entity.KnownCard;
import com.bandup.modules.vocabulary.entity.OpenDeckFlag;
import com.bandup.modules.vocabulary.entity.SubmittedCard;
import com.bandup.modules.vocabulary.entity.VocabItem;
import com.bandup.modules.vocabulary.enumType.WordLevel;
import com.bandup.modules.vocabulary.policy.WordSoundPolicy;

import org.mapstruct.Context;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Mapper(componentModel = "spring")
public interface DeckMapper {
    @Mapping(target = "reading", source = "reading")
    DeckResponse toResponse(
            Deck deck,
            List<VocabItem> items,
            boolean inReview,
            String coverUrl,
            DeckReadingResponse reading,
            @Context WordSoundPolicy.Files sounds);

    DeckSummaryResponse toSummary(
            Deck deck,
            long itemCount,
            long knownCount,
            Instant lastStudiedAt,
            String coverTerm,
            boolean inReview,
            String coverUrl);

    DeckCoverUploadResponse toResponse(ObjectStorage.Upload upload);

    /** Everybody knows a shared deck by the id of the deck itself. */
    @Mapping(target = "id", source = "submission.deck.id")
    @Mapping(target = "title", source = "submission.title")
    @Mapping(target = "description", source = "submission.description")
    @Mapping(target = "reading", source = "reading")
    SharedDeckResponse toShared(
            DeckSubmission submission,
            List<SubmittedCard> items,
            String coverUrl,
            DeckReadingResponse reading);

    @Mapping(target = "id", source = "submission.deck.id")
    SharedDeckSummaryResponse toSharedSummary(
            DeckSubmission submission, WordLevel level, String coverUrl, UUID savedDeckId);

    SharedWordResponse toResponse(KnownCard card);

    /** The same words for a new card. */
    VocabItemRequest toRequest(SubmittedCard card);

    VocabItemRequest toRequest(VocabItem item);

    CreateDeckRequest toRequest(Deck deck, List<VocabItem> items);

    List<SharedDeckResponse.Card> toCards(List<SubmittedCard> cards);

    DeckReviewResponse toResponse(DeckReview step, String actorName);

    /**
     * @param sent null for a deck made on the web
     */
    @Mapping(target = "id", source = "submission.deck.id")
    @Mapping(target = "title", source = "submission.title")
    @Mapping(target = "submittedAt", source = "submission.createdAt")
    @Mapping(target = "packageId", source = "sent.id")
    @Mapping(target = "packageTitle", source = "sent.title")
    WaitingDeckResponse toWaiting(
            DeckSubmission submission,
            String ownerName,
            boolean own,
            IntakePackageRef sent,
            String coverUrl);

    @Mapping(target = "id", source = "flag.id")
    @Mapping(target = "note", source = "note")
    @Mapping(target = "packageId", source = "sent.id")
    @Mapping(target = "packageTitle", source = "sent.title")
    DeckFlagResponse toResponse(OpenDeckFlag flag, boolean own, String note, IntakePackageRef sent);

    @Mapping(target = "reviews", source = "states")
    // The column may be null, and every reader of a card expects a list.
    @Mapping(target = "collocations", defaultExpression = "java(List.of())")
    @Mapping(target = "sound", expression = "java(sounds.of(item.getTerm(), item.getIpa()))")
    VocabItemResponse toResponse(VocabItem item, @Context WordSoundPolicy.Files sounds);
}
