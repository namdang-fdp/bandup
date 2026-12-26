package com.bandup.modules.community.dto.response;

import com.bandup.modules.community.enumType.CalloutTone;

import java.util.List;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonInclude;
import io.swagger.v3.oas.annotations.media.Schema;

/** One node of an article, in the shape of ProseMirror. Absent parts are left out. */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record RichNodeResponse(
        @Schema(
                        requiredMode = Schema.RequiredMode.REQUIRED,
                        allowableValues = {
                            "doc",
                            "paragraph",
                            "heading",
                            "bulletList",
                            "orderedList",
                            "listItem",
                            "blockquote",
                            "callout",
                            "image",
                            "table",
                            "tableRow",
                            "tableHeader",
                            "tableCell",
                            "horizontalRule",
                            "hardBreak",
                            "text"
                        })
                String type,
        Attributes attrs,
        List<Mark> marks,
        String text,
        List<RichNodeResponse> content) {
    @JsonInclude(JsonInclude.Include.NON_NULL)
    @Schema(name = "RichNodeAttributes")
    public record Attributes(
            @Schema(description = "Of a heading: 2, 3 or 4") Integer level,
            @Schema(description = "First number of an ordered list") Integer start,
            CalloutTone tone,
            UUID imageId,
            String alt,
            String caption) {}

    @JsonInclude(JsonInclude.Include.NON_NULL)
    @Schema(name = "RichNodeMark")
    public record Mark(
            @Schema(
                            requiredMode = Schema.RequiredMode.REQUIRED,
                            allowableValues = {"bold", "italic", "link"})
                    String type,
            Link attrs) {}

    @Schema(name = "RichNodeLink")
    public record Link(
            @Schema(description = "https, or a path of this site starting with one slash")
                    String href) {}
}
