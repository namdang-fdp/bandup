package com.bandup.modules.vocabulary.dto.response;

import com.bandup.modules.vocabulary.enumType.IdeaKind;
import com.bandup.modules.vocabulary.enumType.IdeaQuestionStatus;
import com.bandup.modules.vocabulary.enumType.IdeaTopic;

import java.util.UUID;

public record ManagedIdeaQuestionResponse(
        UUID id,
        IdeaQuestionStatus status,
        IdeaTopic topic,
        IdeaKind kind,
        String promptEn,
        String promptVi) {}
