package com.bandup.modules.identity.api;

import com.bandup.modules.identity.api.dto.LearnerCard;
import com.bandup.modules.identity.api.dto.MailRecipient;
import com.bandup.modules.identity.api.dto.PeoplePage;
import com.bandup.modules.identity.api.dto.PeopleQuery;
import com.bandup.modules.identity.api.dto.Person;
import com.bandup.modules.identity.api.dto.SignIn;

import java.time.Instant;
import java.time.ZoneId;
import java.util.Collection;
import java.util.List;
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

    /**
     * Visible learners whose handle, or a word of whose name, begins with the text. An exact handle
     * comes first.
     *
     * @param except whom to leave out; never empty
     */
    List<LearnerCard> searchLearners(String text, Collection<UUID> except, int limit);

    /** The language this user wants explanations in: vi, the default, or en. */
    String explanationLocale(UUID userId);

    /** Where the learner's day begins and ends; Vietnam unless they chose another zone. */
    ZoneId timeZone(UUID userId);

    /**
     * An id of this sign-in that opens nothing by itself, to ask about it later without the cookie.
     * UNAUTHORIZED when it has ended, AUTH_UNAVAILABLE when nobody can tell.
     */
    String loginId(String session);

    /**
     * Whether that sign-in is still open and the account active. AUTH_UNAVAILABLE when nobody can
     * tell.
     */
    boolean loginActive(UUID userId, String loginId);

    /** Whom to write to and how. Empty unless the account is active. */
    Optional<MailRecipient> mailRecipient(UUID userId);

    /**
     * What an active account may do without a session. Permissions that come from ADMIN do not
     * count, since those need a second factor.
     */
    boolean hasPermission(UUID userId, String permission);

    /** For administrators only, like everything below. */
    PeoplePage people(PeopleQuery query);

    Optional<Person> person(UUID userId);

    /** Empty when the auth service does not answer. */
    List<SignIn> signIns(UUID userId);

    /** Who joined in this window, and when. */
    Map<UUID, Instant> joined(Instant from, Instant to);

    /** Refused sign-ins of all accounts together. AUTH_UNAVAILABLE when nobody can tell. */
    int refusedSignIns(int minutes);
}
