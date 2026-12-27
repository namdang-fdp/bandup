package com.bandup.modules.vocabulary.service;

import com.bandup.modules.vocabulary.dto.request.CreateDeckRequest;
import com.bandup.modules.vocabulary.dto.request.ListSubmittedDecksRequest;
import com.bandup.modules.vocabulary.dto.response.DeckReviewResponse;
import com.bandup.modules.vocabulary.dto.response.SubmittedDeckResponse;
import com.bandup.modules.vocabulary.dto.response.WaitingDeckResponse;
import com.bandup.modules.vocabulary.entity.DeckCopy;

import org.springframework.data.domain.Page;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

/**
 * A deck's way into the library. Submitting takes a copy, reviewers read that copy, and learners
 * see it once it is published; the owner goes on with their own deck. A deck that was never
 * submitted is NOT_FOUND for reviewers.
 *
 * <p>Callers check the permission of reviewers. {@code packageId} is null for a single deck.
 */
public interface DeckReviewService {
    /** The copy learners see stays until the new one is published. */
    DeckReviewResponse submit(UUID ownerId, UUID deckId);

    /** Does nothing when a copy waits or was decided on. Packages have limits of their own. */
    void submitFromIntake(UUID ownerId, UUID deckId);

    /**
     * Replaces the deck as {@link DeckService#replace} does. A copy that waits is withdrawn and the
     * new deck sent in its place, all of it or nothing.
     */
    boolean replace(UUID ownerId, UUID deckId, CreateDeckRequest before, CreateDeckRequest data);

    DeckReviewResponse withdraw(UUID ownerId, UUID deckId);

    /** The owner takes their deck out of the library. Copies that learners made stay. */
    void unshare(UUID ownerId, UUID deckId);

    /** Without the names of reviewers. */
    List<DeckReviewResponse> myHistory(UUID ownerId, UUID deckId);

    /** Oldest first. */
    Page<WaitingDeckResponse> waiting(UUID actorId, ListSubmittedDecksRequest request);

    SubmittedDeckResponse getSubmitted(UUID actorId, UUID deckId);

    /**
     * @param ownAllowed whether they may publish their own deck, as administrators do
     * @param submissionId what the reviewer read; DECK_OUTDATED when it is no longer what waits
     */
    void publish(UUID actorId, boolean ownAllowed, UUID deckId, UUID submissionId, UUID packageId);

    void giveBack(UUID actorId, UUID deckId, UUID submissionId, String note, UUID packageId);

    void archive(UUID actorId, UUID deckId, String note, UUID packageId);

    /**
     * Shared decks with more than half of these words, the closest first, three at most.
     *
     * @param except a deck that does not count, or null
     */
    List<DeckCopy> findCopies(Collection<String> terms, UUID except);

    /**
     * The same among the decks of one person, shared or not. Only that person may read the answer.
     *
     * @param exceptItems decks from these items do not count
     */
    List<DeckCopy> findOwnCopies(
            Collection<String> terms, UUID ownerId, Collection<UUID> exceptItems);
}
