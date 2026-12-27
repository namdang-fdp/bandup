package com.bandup.modules.vocabulary.service;

import com.bandup.modules.vocabulary.dto.request.AddVocabItemsRequest;
import com.bandup.modules.vocabulary.dto.request.LookUpTermsRequest;
import com.bandup.modules.vocabulary.dto.response.AppendedCardsResponse;
import com.bandup.modules.vocabulary.dto.response.KnownTermsResponse;

import java.util.UUID;

/** What somebody who fills decks with a script or an AI needs besides sending them. */
public interface DeckToolService {
    /**
     * Adds cards at the end of a deck that came in a package, under the rules of the gate. Cards
     * the deck has already are skipped, so a call that got no answer can be repeated.
     *
     * @param bulk whether the sender may send large amounts
     */
    AppendedCardsResponse append(
            UUID senderId, boolean bulk, UUID itemId, AddVocabItemsRequest request);

    /** Looks in the decks of this person and in the shared library. */
    KnownTermsResponse lookUp(UUID userId, LookUpTermsRequest request);
}
