package com.bandup.modules.identity.api.dto;

import java.util.UUID;

/**
 * A learner as shown to others. When {@code visible} is false, show the card to nobody but the
 * learner: the picture and the handle are null then. The picture's link works for five minutes.
 */
public record LearnerCard(
        UUID id, String displayName, String avatarUrl, String handle, boolean visible) {}
