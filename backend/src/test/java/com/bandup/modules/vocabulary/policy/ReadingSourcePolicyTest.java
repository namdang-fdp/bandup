package com.bandup.modules.vocabulary.policy;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.content.api.dto.TestName;
import com.bandup.modules.vocabulary.policy.ReadingSourcePolicy.Reading;

import org.junit.jupiter.api.Test;

import java.util.Arrays;
import java.util.List;
import java.util.UUID;

class ReadingSourcePolicyTest {
    private static TestName test(String title) {
        var id = UUID.randomUUID();
        return new TestName(id, id, title);
    }

    private static String found(String name, String... titles) {
        List<TestName> tests = Arrays.stream(titles).map(ReadingSourcePolicyTest::test).toList();
        return ReadingSourcePolicy.find(name, tests).map(TestName::title).orElse(null);
    }

    @Test
    void readsTheTestAndThePassage() {
        for (String source :
                List.of("Book 18 Test 1 – P2", "Book 18 Test 1 - P2", " Book 18 Test 1—P2 "))
            assertThat(ReadingSourcePolicy.read(source))
                    .contains(new Reading("Book 18 Test 1", "READING_PASSAGE_2"));
        assertThat(ReadingSourcePolicy.read("VSTEP 2024 - Đề 3 – P4"))
                .contains(new Reading("VSTEP 2024 - Đề 3", "READING_PASSAGE_4"));
    }

    @Test
    void leavesOtherSourcesAlone() {
        for (String source :
                List.of(
                        "",
                        "Book 18",
                        "Book 18 Test 1",
                        "– P1",
                        "Book 18 – P",
                        "Book 18 – P1 and P2",
                        "Book 18 – Page 3"))
            assertThat(ReadingSourcePolicy.read(source)).as(source).isEmpty();
    }

    @Test
    void namesDifferOnlyInWhatDoesNotCount() {
        assertThat(found("Book 18 Test 1", "Book 18 Test 2", "IELTS Book 18 – Test 1 Reading"))
                .isEqualTo("IELTS Book 18 – Test 1 Reading");
        assertThat(found("Đề số 3", "ĐỀ SỐ 3")).isEqualTo("ĐỀ SỐ 3");
        assertThat(found("Book 18 Test 1", "Book 18 Test 10", "Rereading Book 18 Test 1")).isNull();
        assertThat(found("Book 18 Test 1")).isNull();
    }

    @Test
    void twoTestsWithOneNameAreLeftToAPerson() {
        assertThat(found("Book 1", "Book 1", "IELTS Book 1")).isNull();
        var first = test("Book 1");
        var second = new TestName(UUID.randomUUID(), first.origin(), "Book 1");
        assertThat(ReadingSourcePolicy.find("Book 1", List.of(first, second)))
                .as("versions of one test")
                .contains(second);
    }
}
