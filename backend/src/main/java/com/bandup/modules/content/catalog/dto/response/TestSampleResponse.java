package com.bandup.modules.content.catalog.dto.response;

import com.bandup.modules.content.catalog.enumType.SourceType;

import java.util.UUID;

/** A published test that AI may learn the difficulty of one part from. */
public record TestSampleResponse(UUID id, String title, SourceType sourceType) {}
