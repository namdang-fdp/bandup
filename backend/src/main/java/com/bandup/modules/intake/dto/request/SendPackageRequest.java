package com.bandup.modules.intake.dto.request;

import com.bandup.common.config.LargeJson;
import com.bandup.modules.intake.enumType.SourceKind;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import tools.jackson.databind.JsonNode;

import java.util.List;

import com.fasterxml.jackson.annotation.JsonInclude;
import io.swagger.v3.oas.annotations.media.Schema;

public record SendPackageRequest(
        @NotBlank @Size(max = 40) @Schema(example = "TEST") String type,
        @NotBlank @Size(max = 200) @Pattern(regexp = LINE) String title,
        @NotBlank
                @Size(max = 200)
                @Pattern(regexp = LINE)
                @Schema(
                        description =
                                "Your own name for this package. Sending it again gives the same package",
                        example = "book-x-ch1-5")
                String senderRef,
        @Valid Source source,
        @Schema(
                        description =
                                "true asks for a review, so everybody can use it. false, the default, keeps it with you")
                Boolean submit,
        @NotEmpty @Size(max = 200) List<@NotNull @Valid Item> items)
        implements LargeJson {
    private static final String LINE = "[^\\p{Cntrl}\\p{Cs}]*";

    public SendPackageRequest {
        if (submit == null) submit = false;
    }

    @Schema(name = "PackageSourceRequest", description = "Where it comes from")
    public record Source(
            @NotNull SourceKind kind,
            @NotBlank @Size(max = 300) @Pattern(regexp = LINE) String name,
            @Size(max = 1000) @Pattern(regexp = "https?://[^\\s\\p{Cntrl}\\p{Cs}]+") String url) {}

    @Schema(name = "PackageItemRequest")
    public record Item(
            @NotBlank
                    @Size(max = 200)
                    @Pattern(regexp = LINE)
                    @Schema(description = "Your own name for it, unique in the package")
                    String ref,
            @NotNull
                    @Schema(
                            description = "In the shape of GET /intake/types/{code}",
                            implementation = Object.class)
                    JsonNode data,
            // Left out when empty: the hash of a package from before there were notes must not
            // change.
            @JsonInclude(JsonInclude.Include.NON_EMPTY)
                    @Size(max = 50)
                    @Schema(
                            description =
                                    "What a person has to look at, such as an answer you are not sure of. An item with a note is never published together with a whole package")
                    List<@NotNull @Valid Note> notes) {
        public Item {
            if (notes == null) notes = List.of();
        }
    }

    @Schema(name = "PackageItemNoteRequest")
    public record Note(
            @NotBlank @Size(max = 500) @Pattern(regexp = LINE) String text,
            @Size(max = 60)
                    @Pattern(regexp = LINE)
                    @Schema(
                            description = "Code of the part, for a test",
                            example = "READING_PASSAGE_1")
                    String part,
            @Min(0) @Max(100) @Schema(description = "Counted from 0 within the part") Integer group,
            @Min(1) @Max(1000) @Schema(description = "The number printed in the test")
                    Integer question) {}
}
