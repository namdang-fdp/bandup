package com.bandup.modules.vocabulary.mapper;

import com.bandup.modules.vocabulary.dto.request.VocabItemRequest;
import com.bandup.modules.vocabulary.dto.response.DeckResponse;
import com.bandup.modules.vocabulary.dto.response.DeckSummaryResponse;
import com.bandup.modules.vocabulary.dto.response.SharedDeckResponse;
import com.bandup.modules.vocabulary.dto.response.SharedDeckSummaryResponse;
import com.bandup.modules.vocabulary.dto.response.VocabItemResponse;
import com.bandup.modules.vocabulary.entity.Deck;
import com.bandup.modules.vocabulary.entity.VocabItem;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

import java.util.List;

@Mapper(componentModel = "spring")
public interface DeckMapper {
    DeckResponse toResponse(Deck deck, List<VocabItem> items);

    DeckSummaryResponse toSummary(Deck deck, long itemCount, long knownCount, String coverTerm);

    SharedDeckResponse toShared(Deck deck, List<VocabItem> items);

    SharedDeckSummaryResponse toSharedSummary(Deck deck, long itemCount, String coverTerm);

    /** The same words for a new card. */
    VocabItemRequest toRequest(VocabItem item);

    @Mapping(target = "collocations", defaultExpression = "java(List.of())")
    SharedDeckResponse.Card toCard(VocabItem item);

    @Mapping(target = "reviews", source = "states")
    // The column may be null, and every reader of a card expects a list.
    @Mapping(target = "collocations", defaultExpression = "java(List.of())")
    VocabItemResponse toResponse(VocabItem item);
}
