package com.bandup.modules.practice.listening.entity;

import com.bandup.modules.practice.policy.TextPolicy;

import java.util.List;

/** A sentence as ai-service gets it. Its lists about words follow this one. */
public record SpokenText(String text, List<String> words) {
    public static SpokenText of(String text) {
        return new SpokenText(text, TextPolicy.words(text));
    }
}
