package com.bandup.modules.identity.api;

import com.bandup.modules.identity.api.dto.LearnerCard;
import com.bandup.modules.identity.api.dto.MailRecipient;

import java.time.ZoneId;
import java.util.Collection;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

public interface IdentityApi {
    /** Names by user id. Unknown ids are left out. */
    Map<UUID, String> displayNames(Collection<UUID> userIds);

    /**
     * Cards by user id, for showing learners to each other. Unknown and deleted ids are left out.
     */
    Map<UUID, LearnerCard> learnerCards(Collection<UUID> userIds);

    /** The language this user wants explanations in: vi, the default, or en. */
    String explanationLocale(UUID userId);

    /** Where the learner's day begins and ends; Vietnam unless they chose another zone. */
    ZoneId timeZone(UUID userId);

    /** Whom to write to and how. Empty unless the account is active. */
    Optional<MailRecipient> mailRecipient(UUID userId);
}
