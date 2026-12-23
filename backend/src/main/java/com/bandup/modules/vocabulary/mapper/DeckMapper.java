package com.bandup.modules.vocabulary.mapper;

import com.bandup.modules.vocabulary.dto.response.DeckResponse;
import com.bandup.modules.vocabulary.dto.response.DeckSummaryResponse;
import com.bandup.modules.vocabulary.dto.response.VocabItemResponse;
import com.bandup.modules.vocabulary.entity.Deck;
import com.bandup.modules.vocabulary.entity.VocabItem;

import org.mapstruct.Mapper;

import java.util.List;

@Mapper(componentModel = "spring")
public interface DeckMapper {
    DeckResponse toResponse(Deck deck, List<VocabItem> items);

    DeckSummaryResponse toSummary(Deck deck, long itemCount);

    VocabItemResponse toResponse(VocabItem item);
}
