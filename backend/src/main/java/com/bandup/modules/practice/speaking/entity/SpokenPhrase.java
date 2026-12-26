package com.bandup.modules.practice.speaking.entity;

import java.util.List;

/**
 * A piece of an answer as the recognizer understood it. Times count from the start of the answer.
 */
public record SpokenPhrase(
        String text,
        int offsetMs,
        int durationMs,
        Double accuracy,
        Double fluency,
        List<Word> words) {

    /** The accuracy is 0 to 100. The error is Mispronunciation, or null. */
    public record Word(String text, int offsetMs, int durationMs, Double accuracy, String error) {}
}
