package com.bandup.modules.practice.policy;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class SentencePolicyTest {
    @Test
    void cutsSentences() {
        assertThat(
                        SentencePolicy.split(
                                "Mr. Smith opens at 9 a.m. on Monday. Is that late? No!\n\n**Bye.**\n…"))
                .containsExactly(
                        "Mr. Smith opens at 9 a.m. on Monday.", "Is that late?", "No!", "Bye.");
        assertThat(SentencePolicy.split(" \n - \n")).isEmpty();
        assertThat(SentencePolicy.split("I met Dr.")).containsExactly("I met Dr.");
    }

    @Test
    void dropsSpeakers() {
        assertThat(
                        SentencePolicy.split(
                                "Lan: Hello.\nMinh Anh: Hi. How are you?\nLan: Fine.\nMinh Anh: Good."))
                .containsExactly("Hello.", "Hi.", "How are you?", "Fine.", "Good.");
        assertThat(SentencePolicy.split("**Woman:** Hello.\nMan 2: Hi."))
                .containsExactly("Hello.", "Hi.");
        assertThat(SentencePolicy.split("Remember: bring a pen."))
                .containsExactly("Remember: bring a pen.");
    }

    @ParameterizedTest
    @ValueSource(
            strings = {
                "Question 3.",
                "**Question 3.**",
                "QUESTION 12:",
                "Question 7",
                "Questions 1 to 5.",
                "Questions 1–5",
                "Questions 9 and 10.",
                "Questions 11 through 20:",
                "Question one.",
                "Questions one to five.",
                "Part 2.",
                "Section 4",
                "Questions thirty-one to forty."
            })
    void dropsLinesThatOnlyNumberTheQuestions(String line) {
        assertThat(SentencePolicy.split("Hello.\n" + line + "\nBye."))
                .containsExactly("Hello.", "Bye.");
    }

    @Test
    void dropsTheNumberInFrontOfWhatIsSaid() {
        assertThat(
                        SentencePolicy.split(
                                "**Question 3.** Good evening. Bye.\nQuestion 4: Hello.\nQuestions 5–6: Hi."))
                .containsExactly("Good evening.", "Bye.", "Hello.", "Hi.");
    }

    @Test
    void keepsWhatIsSaidAboutQuestions() {
        assertThat(
                        SentencePolicy.split(
                                "Question three is hard. Questions?\nPart 2 starts now.\nQuestion time."))
                .containsExactly(
                        "Question three is hard.",
                        "Questions?",
                        "Part 2 starts now.",
                        "Question time.");
        assertThat(SentencePolicy.split("Question 1.\nQuestions 2 to 4.")).isEmpty();
    }
}
