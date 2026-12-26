package com.bandup.modules.content.importing.dto.response;

import com.bandup.modules.content.importing.enumType.ImportFileRole;
import com.bandup.modules.content.importing.enumType.ImportMarkCode;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

/** What AI read a test from. Both lists are empty when it did not. */
public record TestSourceResponse(List<File> files, List<Mark> marks) {
    @Schema(name = "TestSourceFile")
    public record File(
            @Schema(description = "Empty for pasted text") String name,
            ImportFileRole role,
            String mimeType,
            @Schema(
                            types = {"string", "null"},
                            description =
                                    "Signed, for one hour. Null for reviewers, pasted text and files older than 30 days")
                    String url,
            @Schema(types = {"integer", "null"}) Integer pageCount,
            List<Page> pages) {}

    @Schema(
            name = "TestSourcePage",
            description = "Plain text of strangers: never show it as HTML or Markdown")
    public record Page(
            int number,
            String text,
            @Schema(description = "Pieces of the text that nobody sees in the file")
                    List<String> hidden,
            @Schema(description = "Read from a picture by AI") boolean scan) {}

    @Schema(
            name = "TestSourceMark",
            description = "A place by its position, as ids change with every save")
    public record Mark(
            ImportMarkCode code,
            @Schema(example = "READING_PASSAGE_1") String partCode,
            @Schema(
                            types = {"integer", "null"},
                            description = "Position in the part, from 0. Null for the part itself")
                    Integer group,
            @Schema(
                            types = {"integer", "null"},
                            description = "Number of the question. Null for the group itself")
                    Integer question,
            @Schema(
                            types = {"string", "null"},
                            description = "The words in question")
                    String text) {}
}
