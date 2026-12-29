package com.bandup.modules.practice.listening.entity;

import java.util.List;
import java.util.UUID;

/**
 * Sentences that follow each other and are translated in one request.
 *
 * @param requestId the same for the same texts in the same round, so they are paid once
 * @param first the index of the first sentence
 */
public record TranslationWork(UUID requestId, int first, List<String> texts) {}
