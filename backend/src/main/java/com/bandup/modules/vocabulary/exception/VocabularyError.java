package com.bandup.modules.vocabulary.exception;

import com.bandup.common.exception.ErrorCode;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;

@RequiredArgsConstructor
public enum VocabularyError implements ErrorCode {
    TOO_MANY_DECKS(HttpStatus.CONFLICT, "A learner keeps up to 100 decks"),
    DECK_FULL(HttpStatus.CONFLICT, "A deck holds up to 500 cards"),
    CARDS_GONE(HttpStatus.CONFLICT, "Some of these cards are not in the deck");

    private final HttpStatus status;
    private final String message;

    public HttpStatus status() {
        return status;
    }

    public String message() {
        return message;
    }
}
