package com.bandup.modules.vocabulary.entity;

import com.bandup.modules.vocabulary.enumType.IdeaMark;

import java.util.List;

/**
 * What the AI said about one answer. The segments in order are the whole answer; their kind is null
 * for plain text, and only FIX and GAP have a replacement and a note.
 */
public record IdeaFeedback(String praise, List<Segment> segments, Version sample, Version upgrade) {
    public record Segment(String text, IdeaMark kind, String replacement, String note) {}

    /** English, its Vietnamese translation, and what is worth learning in it. */
    public record Version(String text, String translation, String note) {}
}
