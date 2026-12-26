package com.bandup.modules.community.entity;

import com.bandup.modules.community.enumType.CalloutTone;

import java.util.List;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonInclude;

/**
 * One node of an article, in the shape of ProseMirror. Only RichTextPolicy makes them, so whatever
 * is stored was checked. Absent parts are null.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record RichNode(
        String type, Attributes attrs, List<Mark> marks, String text, List<RichNode> content) {
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Attributes(
            Integer level,
            Integer start,
            CalloutTone tone,
            UUID imageId,
            String alt,
            String caption) {}

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Mark(String type, Link attrs) {}

    public record Link(String href) {}

    public List<RichNode> children() {
        return content == null ? List.of() : content;
    }
}
