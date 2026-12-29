package com.bandup.modules.practice.attempt.policy;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.practice.policy.PassagePolicy;

import org.junit.jupiter.api.Test;

import java.util.List;

class EvidencePolicyTest {
    private static final String PASSAGE =
            """
            # The Glass Garden

            **A** Mrs. Orla Finch grew *orchids* on the roof. Nobody in the town believed her.
            She sold the first ones in 1931.

            **B** The keeper’s “quiet hour” began at dusk; the lamps
            went out one by one. Rain fell. Rain fell again and the lamps went out.
            """;

    private static List<String> found(String... explanations) {
        var passage = PassagePolicy.read(PASSAGE);
        return EvidencePolicy.find(passage, explanations).stream()
                .map(span -> passage.text().substring(span.start(), span.end()))
                .toList();
    }

    @Test
    void oneQuotationGivesTheWholeSentence() {
        assertThat(found("Bài viết \"sold the first ones\", nên chọn A."))
                .containsExactly("She sold the first ones in 1931.");
        // A title such as Mrs. ends no sentence, and the letter of the paragraph belongs to it.
        assertThat(found("Đoạn A: “grew orchids on the roof”."))
                .containsExactly("A Mrs. Orla Finch grew orchids on the roof.");
    }

    @Test
    void severalQuotationsAreInTheOrderOfThePassage() {
        assertThat(found("“the first ones in 1931” và trước đó “Nobody in the town”"))
                .containsExactly(
                        "Nobody in the town believed her.", "She sold the first ones in 1931.");
        assertThat(found("“Nobody in the” … “town believed her”"))
                .containsExactly("Nobody in the town believed her.");
        assertThat(found("Vì “Nobody in the town”.", "It says \"nobody in the town\"."))
                .containsExactly("Nobody in the town believed her.");
        assertThat(found("“believed her. She sold the first”"))
                .containsExactly(
                        "Nobody in the town believed her.\nShe sold the first ones in 1931.");
    }

    @Test
    void spacesCaseQuotationMarksAndMarkdownDoNotCount() {
        assertThat(found("“THE KEEPER'S  \"quiet\nhour\" began”"))
                .containsExactly(
                        "B The keeper’s “quiet hour” began at dusk; the lamps\nwent out one by one.");
        assertThat(found("Xem \"grew **orchids** on\"."))
                .containsExactly("A Mrs. Orla Finch grew orchids on the roof.");
    }

    @Test
    void whatIsThereTwiceTellsNothing() {
        assertThat(found("“the lamps went out”")).isEmpty();
        assertThat(found("“the lamps went out” sau khi “Nobody in the town”"))
                .containsExactly("Nobody in the town believed her.");
    }

    @Test
    void itNeverGuesses() {
        assertThat(found("Không có câu trích nào.")).isEmpty();
        assertThat(found("“She sold the last ones”")).isEmpty();
        assertThat(found("“in 1931”")).isEmpty();
        assertThat(found((String) null, null)).isEmpty();
        assertThat(found("")).isEmpty();
    }

    @Test
    void whatStandsBetweenTwoQuotationsIsNone() {
        // The words between the second mark and the third are not quoted.
        assertThat(found("\"her\" Nobody in the town \"her\"")).isEmpty();
        assertThat(found("Thiếu dấu \" ở đây.\n\n\"Nobody in the town\""))
                .containsExactly("Nobody in the town believed her.");
    }
}
