package com.bandup.modules.practice.listening.entity;

import java.util.List;

/** What ai-service answers: one translation per sentence, in order. */
public record ClipTranslation(List<String> translations) {
    public boolean fits(int sentences) {
        return translations != null
                && translations.size() == sentences
                && translations.stream().noneMatch(text -> text == null || text.isBlank());
    }
}
