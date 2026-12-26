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
                                "Markdown without the title. Allowed: paragraphs, headings from ## to ####, lists, quotes, tables, horizontal lines, bold, italic, and https links. Refused: HTML, code, pictures. At least 300 characters to be reviewed")
                @NotBlank
                @Size(max = 100_000)
                String markdown,
        @Schema(
                        description =
                                "Up to 5 tags by their slug, such as vstep or tu-vung. One is needed to be reviewed")
                @NotNull
                @Size(max = 5)
                @UniqueElements
                List<@NotNull String> tags) {
    public SendPostRequest {
        title = title == null ? null : Normalizer.normalize(title.strip(), Normalizer.Form.NFC);
        tags = tags == null ? List.of() : tags;
    }
}
