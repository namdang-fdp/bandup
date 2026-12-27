package com.bandup.modules.vocabulary.service;

import com.bandup.common.security.SessionAuthenticator.Principal;
import com.bandup.modules.vocabulary.dto.request.ListSubmittedDecksRequest;
import com.bandup.modules.vocabulary.dto.request.ReportDeckRequest;
import com.bandup.modules.vocabulary.dto.response.DeckFlagReceiptResponse;
import com.bandup.modules.vocabulary.dto.response.DeckFlagResponse;

import org.springframework.data.domain.Page;

import java.time.Instant;
import java.util.UUID;

/** What learners report about shared decks. Owners learn neither who nor how many. */
public interface DeckFlagService {
    /** The same report again changes nothing while the first is open. */
    DeckFlagReceiptResponse report(UUID reporterId, UUID deckId, ReportDeckRequest request);

    /** Copyright and what is inappropriate first, then the oldest. */
    Page<DeckFlagResponse> list(Principal actor, ListSubmittedDecksRequest request);

    /** There was something to do, and it is done. */
    void resolve(Principal actor, UUID flagId);

    void dismiss(Principal actor, UUID flagId);

    /** Of reports closed more than 90 days before. */
    void forgetReporters(Instant now);
}
