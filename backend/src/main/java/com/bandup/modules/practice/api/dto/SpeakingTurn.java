package com.bandup.modules.practice.api.dto;

/**
 * Where somebody is on their way through the speaking room.
 *
 * @param state WAITING, CALLED while a place is kept for them, or DONE when they came out a few
 *     minutes ago
 * @param place 1 is next; 0 unless they wait
 */
public record SpeakingTurn(String state, int place) {}
