package com.bandup.modules.content.catalog.dto.request;

import com.bandup.modules.content.catalog.enumType.ExamCode;
import com.bandup.modules.content.catalog.enumType.MediaKind;
import com.bandup.modules.content.catalog.enumType.QuestionType;
import com.bandup.modules.content.catalog.enumType.SourceType;
import com.bandup.modules.content.catalog.enumType.TestDifficulty;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.content.catalog.enumType.TestTopic;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * A whole test. Order follows the arrays; the server derives skills and points. Absent lists are
 * empty, and everything without {@code @NotNull} may be missing until the test is published.
 */
public record SaveTestRequest(
        @NotNull ExamCode examCode,
        @NotNull TestKind kind,
        @NotBlank @Size(max = 200) @Pattern(regexp = "[^\\p{Cntrl}\\p{Cs}]*") String title,
        @Size(max = LONG) @Pattern(regexp = TEXT) String description,
        @Min(1) @Max(DAY) Integer durationSeconds,
        @NotNull SourceType sourceType,
        @Size(max = SHORT) @Pattern(regexp = TEXT) String sourceRef,
        @Schema(description = "What most of it is about. Leave it out when it has no single topic")
                TestTopic topic,
        @Schema(description = "Among tests of the same exam. Leave it out when you cannot tell")
                TestDifficulty difficulty,
        @Size(max = 20) List<@NotNull @Valid Section> sections,
        @Size(max = 200)
                @Pattern(regexp = "[^\\p{Cntrl}\\p{Cs}]*")
                @Schema(
                        description =
                                "The book or collection it is printed in, with its number, such as"
                                        + " \"Cambridge IELTS 18\". Tests are listed by it. Leave it"
                                        + " out to keep what is there, send \"\" to remove it")
                String book,
        @Min(1)
                @Max(999)
                @Schema(description = "Which test of that book it is: 3 for Test 3 or Đề 3")
                Integer bookTest) {
    /** Postgres stores neither NUL nor half a surrogate pair. */
    private static final String TEXT = "[^\\x00\\p{Cs}]*";

    private static final int SHORT = 1000;
    private static final int LONG = 50_000;
    private static final int DAY = 86_400;

    public SaveTestRequest {
        title = title == null ? null : title.strip();
        sections = orEmpty(sections);
        book = book == null ? null : book.strip();
    }

    @Schema(name = "TestSectionRequest")
    public record Section(
            @NotNull
                    @Pattern(regexp = "(LISTENING|READING|WRITING|SPEAKING)_[A-Z0-9_]{1,40}")
                    @Schema(example = "LISTENING_PART_1")
                    String partCode,
            @Size(max = 200) @Pattern(regexp = TEXT) String title,
            @Size(max = LONG) @Pattern(regexp = TEXT) String instructions,
            @Min(1) @Max(DAY) Integer durationSeconds,
            @Valid SectionContent content,
            @Size(max = 5) List<@NotNull @Valid Media> media,
            @Size(max = 20) List<@NotNull @Valid Group> groups,
            @Schema(
                            description =
                                    "What this Listening or Speaking part is about. Learners browse"
                                            + " by it. Leave it out when it has no single topic")
                    TestTopic topic) {
        public Section {
            media = orEmpty(media);
            groups = orEmpty(groups);
        }
    }

    @Schema(name = "TestSectionContentRequest", description = "Markdown")
    public record SectionContent(
            @Size(max = LONG) @Pattern(regexp = TEXT) String passage,
            @Size(max = LONG) @Pattern(regexp = TEXT) String transcript) {}

    @Schema(name = "TestGroupRequest")
    public record Group(
            @NotNull QuestionType questionType,
            @Size(max = LONG) @Pattern(regexp = TEXT) String instructions,
            @Valid GroupContent content,
            @Size(max = 5) List<@NotNull @Valid Media> media,
            @Size(max = 40) List<@NotNull @Valid Question> questions) {
        public Group {
            media = orEmpty(media);
            questions = orEmpty(questions);
        }
    }

    @Schema(name = "TestGroupContentRequest", description = "Options shared by the group")
    public record GroupContent(
            @Size(max = LONG) @Pattern(regexp = TEXT) String text,
            @Size(max = 12) List<@NotNull @Valid Option> options,
            @Size(max = LONG) @Pattern(regexp = TEXT) String transcript) {}

    @Schema(name = "TestQuestionRequest")
    public record Question(
            @NotNull @Min(1) @Max(200) Integer number,
            @NotNull @Valid Prompt prompt,
            @Size(max = 20) @Schema(description = "Option keys, or every accepted spelling")
                    List<@NotNull @Size(max = SHORT) @Pattern(regexp = TEXT) String> answers,
            @Valid Explanation explanation,
            @Size(max = 5) List<@NotNull @Valid Media> media) {
        public Question {
            answers = orEmpty(answers);
            media = orEmpty(media);
        }
    }

    @Schema(name = "TestPromptRequest")
    public record Prompt(
            @Size(max = LONG) @Pattern(regexp = TEXT) String text,
            @Size(max = 12) List<@NotNull @Valid Option> options) {}

    @Schema(name = "TestOptionRequest")
    public record Option(
            @NotNull @Size(max = SHORT) @Pattern(regexp = TEXT) String key,
            @Size(max = SHORT) @Pattern(regexp = TEXT) String text) {}

    @Schema(name = "TestExplanationRequest")
    public record Explanation(
            @Size(max = LONG) @Pattern(regexp = TEXT) String vi,
            @Size(max = LONG) @Pattern(regexp = TEXT) String en) {}

    @Schema(
            name = "TestMediaRequest",
            description = "Either the id of a file already in this test, or the key of an upload")
    public record Media(@NotNull MediaKind kind, UUID id, @Size(max = 300) String uploadKey) {}

    private static <T> List<T> orEmpty(List<T> list) {
        return list == null ? List.of() : list;
    }
}
