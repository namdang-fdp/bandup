package com.bandup.modules.intake.api.dto;

import java.util.UUID;

/**
 * The reviewer behind an action.
 *
 * @param ownAllowed whether they may decide on their own content, as administrators do
 */
public record IntakeActor(UUID id, boolean ownAllowed) {}
