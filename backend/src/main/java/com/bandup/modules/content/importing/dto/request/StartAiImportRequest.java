package com.bandup.modules.content.importing.dto.request;

import com.bandup.modules.content.catalog.enumType.ExamCode;
import com.bandup.modules.content.catalog.enumType.SourceType;
import com.bandup.modules.content.importing.enumType.ImportFileRole;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

import com.fasterxml.jackson.annotation.JsonIgnore;
import io.swagger.v3.oas.annotations.media.Schema;

/** One test, from files or pasted text. Its answers may stand in the test, elsewhere or nowhere. */
public record StartAiImportRequest(
        @NotNull ExamCode examCode,
        @NotBlank @Size(max = 200) @Pattern(regexp = LINE) String title,
        @NotNull SourceType sourceType,
        @Size(max = 1000) @Pattern(regexp = TEXT) String sourceRef,
        @Size(max = 30) List<@NotNull @Valid File> files,
        @Size(max = 120_000)
                @Pattern(regexp = TEXT)
                @Schema(description = "Pasted text of the test")
                String text,
        @Size(max = 120_000) @Pattern(regexp = TEXT) @Schema(description = "Pasted answers")
                String answers) {
    /** Postgres stores neither NUL nor half a surrogate pair. */
    private static final String TEXT = "[^\\x00\\p{Cs}]*";

    private static final String LINE = "[^\\p{Cntrl}\\p{Cs}]*";

    public StartAiImportRequest {
        title = title == null ? null : title.strip();
        files = files == null ? List.of() : files;
    }

    @Schema(name = "AiImportFileRequest")
    public record File(
            @NotBlank @Size(max = 300) String uploadKey,
            @NotNull ImportFileRole role,
            @NotBlank @Size(max = 200) @Pattern(regexp = LINE) String name,
            @Min(1) @Schema(description = "Pages of a PDF to read, all of them when absent")
                    Integer fromPage,
            @Min(1) Integer toPage) {
        @JsonIgnore
        @AssertTrue
        @Schema(hidden = true)
        public boolean isRangeForward() {
            return fromPage == null || toPage == null || fromPage <= toPage;
        }
    }

    /** Before anything is paid for: the draft would be refused. */
    @JsonIgnore
    @AssertTrue
    @Schema(hidden = true)
    public boolean isSourceNotOurs() {
        return sourceType != SourceType.AI_GENERATED;
    }

    @JsonIgnore
    @AssertTrue
    @Schema(hidden = true)
    public boolean isTestThere() {
        return text != null && !text.isBlank()
                || files.stream().anyMatch(f -> f != null && f.role() == ImportFileRole.TEST);
    }
}
