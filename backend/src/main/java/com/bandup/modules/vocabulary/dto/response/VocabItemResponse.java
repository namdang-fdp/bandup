package com.bandup.modules.vocabulary.dto.response;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record VocabItemResponse(
        UUID id,
        String term,
        String meaningVi,
        @Schema(types = {"string", "null"}) String partOfSpeech,
        @Schema(types = {"string", "null"}) String ipa,
        @Schema(types = {"string", "null"}) String exampleEn,
        @Schema(types = {"string", "null"}) String exampleVi,
        List<String> collocations) {}
