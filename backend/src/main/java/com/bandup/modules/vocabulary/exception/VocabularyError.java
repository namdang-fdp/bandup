package com.bandup.modules.vocabulary.exception;

import com.bandup.common.exception.ErrorCode;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;

@RequiredArgsConstructor
public enum VocabularyError implements ErrorCode {
    TOO_MANY_DECKS(HttpStatus.CONFLICT, "A learner keeps up to 100 decks"),
    DECK_FULL(HttpStatus.CONFLICT, "A deck holds up to 500 cards"),
    DECK_EMPTY(HttpStatus.CONFLICT, "A deck without cards cannot be shared"),
    DECK_IN_REVIEW(HttpStatus.CONFLICT, "This deck is already waiting for a review"),
    DECK_NOT_IN_REVIEW(HttpStatus.CONFLICT, "This deck is not waiting for a review"),
    DECK_NOT_SHARED(HttpStatus.CONFLICT, "Learners do not see this deck"),
    DECK_OUTDATED(HttpStatus.CONFLICT, "The owner sent this deck again; read it first"),
    OWN_DECK(HttpStatus.CONFLICT, "Somebody else must publish your own deck"),
    OWN_DECK_FLAG(HttpStatus.CONFLICT, "Somebody else must close reports about your own deck"),
    DECK_FLAG_CLOSED(HttpStatus.CONFLICT, "Somebody already closed this report"),
    CARDS_GONE(HttpStatus.CONFLICT, "Some of these cards are not in the deck"),
    IDEA_QUESTION_ANSWERED(HttpStatus.CONFLICT, "Learners have answered this question"),
    IDEA_QUESTION_DECIDED(HttpStatus.CONFLICT, "Somebody decided on this question already"),
    IDEA_UNAVAILABLE(HttpStatus.SERVICE_UNAVAILABLE, "AI feedback is turned off"),
    IDEA_IN_PROGRESS(HttpStatus.CONFLICT, "Another answer is still waiting for its feedback"),
    IDEA_LIMIT_REACHED(HttpStatus.CONFLICT, "No answers left today"),
    IDEA_SOLD_OUT(HttpStatus.CONFLICT, "Today's AI feedback for everyone is used up");

    private final HttpStatus status;
    private final String message;

    public HttpStatus status() {
        return status;
    }

    public String message() {
        return message;
    }
}
