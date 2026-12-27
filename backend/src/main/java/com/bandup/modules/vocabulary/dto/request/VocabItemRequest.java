package com.bandup.modules.vocabulary.dto.request;

import com.bandup.modules.vocabulary.enumType.WordLevel;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.text.Normalizer;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

/** Plain text, never Markdown or HTML. What is left out is stored as empty. */
public record VocabItemRequest(
        @NotBlank
                @Size(max = 200)
                @Pattern(regexp = TEXT)
                @Schema(description = "The English word or phrase")
                String term,
        @NotBlank @Size(max = 1000) @Pattern(regexp = TEXT) String meaningVi,
        @Size(max = 50) @Pattern(regexp = TEXT) String partOfSpeech,
        @Size(max = 200) @Pattern(regexp = TEXT) String ipa,
        @Size(max = 1000) @Pattern(regexp = TEXT) String exampleEn,
        @Size(max = 1000) @Pattern(regexp = TEXT) String exampleVi,
        @Size(max = 20) @Schema(description = "Phrases the word is often part of")
                List<@NotBlank @Size(max = 200) @Pattern(regexp = TEXT) String> collocations,
        @Size(max = 20)
                @Schema(
                        description =
                                "Words made from the same root, such as decision and decisive for decide")
                List<@NotBlank @Size(max = 200) @Pattern(regexp = TEXT) String> wordFamily,
        @Size(max = 20) List<@NotBlank @Size(max = 200) @Pattern(regexp = TEXT) String> synonyms,
        @Size(max = 20) List<@NotBlank @Size(max = 200) @Pattern(regexp = TEXT) String> antonyms,
        @Schema(description = "On the CEFR scale. Leave it out when the source does not say")
                WordLevel level,
        @Size(max = 100)
                @Pattern(regexp = TEXT)
                @Schema(description = "In a word or two", example = "Environment")
                String topic,
        @Size(max = 1000)
                @Pattern(regexp = TEXT)
                @Schema(description = "The sentence the word was met in, word for word")
                String sourceSentence,
        @Size(max = 300)
                @Pattern(regexp = TEXT)
                @Schema(description = "Where that is", example = "Book X, test 2, passage 1")
                String sourceRef) {
    /** Postgres stores neither NUL nor half a surrogate pair. */
    static final String TEXT = "[^\\x00\\p{Cs}]*";

    public VocabItemRequest {
        term = strip(term);
        meaningVi = strip(meaningVi);
        partOfSpeech = strip(partOfSpeech);
        ipa = strip(ipa);
        exampleEn = strip(exampleEn);
        exampleVi = strip(exampleVi);
        collocations = strip(collocations);
        wordFamily = strip(wordFamily);
        synonyms = strip(synonyms);
        antonyms = strip(antonyms);
        topic = strip(topic);
        sourceSentence = strip(sourceSentence);
        sourceRef = strip(sourceRef);
    }

    private static List<String> strip(List<String> texts) {
        return texts == null ? List.of() : texts.stream().map(VocabItemRequest::strip).toList();
    }

    /**
     * Zero-width characters, which copied text often carries. The joiner stays inside an emoji,
     * where it holds the parts together.
     */
    private static final String INVISIBLE =
            "[\\u200B\\u200C\\u200E\\u200F\\u2060\\uFEFF]"
                    + "|\\u200D(?!\\p{IsExtended_Pictographic})";

    /**
     * The form in which text is stored and searched, so that two texts that look the same are the
     * same. Null when nothing is left.
     */
    static String strip(String text) {
        if (text == null) return null;
        var clean =
                Normalizer.normalize(text, Normalizer.Form.NFC).replaceAll(INVISIBLE, "").strip();
        return clean.isEmpty() ? null : clean;
    }
}
