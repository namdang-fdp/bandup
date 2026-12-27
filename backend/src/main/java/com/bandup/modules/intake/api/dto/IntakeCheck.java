package com.bandup.modules.intake.api.dto;

import java.util.Collection;
import java.util.UUID;

/**
 * What a check has to know besides the items.
 *
 * @param submit whether everybody is meant to see the items
 * @param ownerId whose private content is compared too, or null when somebody else will read the
 *     findings: they name what they found
 * @param itemIds the items themselves when they are stored. What they were made into is no copy
 */
public record IntakeCheck(boolean submit, UUID ownerId, Collection<UUID> itemIds) {}
