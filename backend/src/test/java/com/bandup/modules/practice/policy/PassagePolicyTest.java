package com.bandup.modules.practice.policy;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestFactory;

import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.util.stream.Stream;

class PassagePolicyTest {
    /** The browser is tested with the same file. */
    @TestFactory
    Stream<DynamicTest> readsWhatTheBrowserReads() throws IOException {
        try (var file = getClass().getResourceAsStream("/passage-texts.json")) {
            return JsonMapper.shared()
                    .readTree(file)
                    .valueStream()
                    .map(one ->
                            DynamicTest.dynamicTest(
                                    one.path("name").asString(),
                                    () ->
                                            assertThat(
                                                            PassagePolicy.read(
                                                                            one.path("markdown")
                                                                                    .asString())
                                                                    .text())
                                                    .isEqualTo(one.path("text").asString())));
        }
    }

    @Test
    void knowsWhereParagraphsStartAndEnd() {
        var passage = PassagePolicy.read("## A\n\nOne *two*\nthree.\n\n- four");
        assertThat(passage.blocks())
                .extracting(block -> passage.text().substring(block.start(), block.end()))
                .containsExactly("A", "One two\nthree.", "four");
    }
}
