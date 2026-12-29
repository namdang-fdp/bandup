package com.bandup.modules.practice.policy;

import java.util.ArrayList;
import java.util.List;

/** Cuts the sentences of a clip that have no translation into requests for ai-service. */
public final class TranslationPolicy {
    /** So many rounds may end with sentences missing. */
    public static final int MAX_TRIES = 5;

    /** Limits of ai-service for one request. */
    private static final int MOST_SENTENCES = 100;

    private static final int MOST_CHARACTERS = 3000;

    /** After a refusal, so that one odd sentence does not take many others with it. */
    private static final int FEWER_CHARACTERS = 600;

    public record Line(int index, String text) {}

    private TranslationPolicy() {}

    /**
     * A group never reaches across a sentence that is done. So a round that goes on after an
     * interruption makes the same groups as before, and ai-service knows them already.
     *
     * @param missing in the order of the clip
     */
    public static List<List<Line>> groups(List<Line> missing, int tries) {
        int most = tries == 0 ? MOST_CHARACTERS : FEWER_CHARACTERS;
        List<List<Line>> groups = new ArrayList<>();
        int size = 0;
        for (var line : missing) {
            var group = groups.isEmpty() ? null : groups.getLast();
            if (group == null
                    || group.getLast().index() + 1 != line.index()
                    || group.size() == MOST_SENTENCES
                    || size + line.text().length() > most) {
                group = new ArrayList<>();
                groups.add(group);
                size = 0;
            }
            group.add(line);
            size += line.text().length();
        }
        return groups;
    }
}
