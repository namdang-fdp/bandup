package com.bandup.modules.community.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import org.hibernate.validator.constraints.UniqueElements;

import java.text.Normalizer;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

/** An article in a package. */
public record SendPostRequest(
        @Schema(description = "At least 10 characters to be reviewed")
                @NotBlank
                @Size(max = 150)
                @Pattern(regexp = "[^\\p{Cntrl}\\p{Cs}]*")
                String title,
        @Schema(
                        description =
                                "Markdown without the title. Allowed: paragraphs, headings from ## to ####, lists, quotes, tables, horizontal lines, bold, italic, and https links. A picture is a paragraph of its own, ![what it shows](key \"caption\"), where key comes from prepare_upload with kind IMAGE; the caption may be left out. Refused: HTML, code, pictures from elsewhere. At least 300 characters to be reviewed")
                @NotBlank
                @Size(max = 100_000)
                String markdown,
        @Schema(
                        description =
                                "Up to 5 tags by their slug, such as vstep or tu-vung. One is needed to be reviewed")
                @NotNull
                @Size(max = 5)
                @UniqueElements
                List<@NotNull String> tags,
        @Schema(
                        types = {"string", "null"},
                        description =
                                "The picture on the card and above the article: a key from prepare_upload, or the id get_item gives. Leave it out for none")
                @Size(max = 200)
                String cover) {
    public SendPostRequest {
        title = title == null ? null : Normalizer.normalize(title.strip(), Normalizer.Form.NFC);
        tags = tags == null ? List.of() : tags;
        cover = cover == null || cover.isBlank() ? null : cover.strip();
    }
}
