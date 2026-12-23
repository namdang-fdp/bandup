package com.bandup.modules.content.catalog.repository;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.database.PostgresTestBase;
import com.bandup.modules.content.catalog.entity.AnswerKey;
import com.bandup.modules.content.catalog.entity.ExamTest;
import com.bandup.modules.content.catalog.entity.Explanation;
import com.bandup.modules.content.catalog.entity.GroupContent;
import com.bandup.modules.content.catalog.entity.MediaAsset;
import com.bandup.modules.content.catalog.entity.Option;
import com.bandup.modules.content.catalog.entity.Question;
import com.bandup.modules.content.catalog.entity.QuestionGroup;
import com.bandup.modules.content.catalog.entity.QuestionPrompt;
import com.bandup.modules.content.catalog.entity.SectionContent;
import com.bandup.modules.content.catalog.entity.TestSection;
import com.bandup.modules.content.catalog.enumType.ExamCode;
import com.bandup.modules.content.catalog.enumType.MediaKind;
import com.bandup.modules.content.catalog.enumType.QuestionType;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.SourceType;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.content.catalog.enumType.TestStatus;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@SpringBootTest
class ExamTestRepositoryTest {
    @Autowired ExamTestRepository tests;
    @Autowired MediaAssetRepository media;
    @Autowired TransactionTemplate transaction;
    @Autowired JdbcTemplate jdbc;

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) throws Exception {
        PostgresTestBase.registerFresh(registry, "exam_tests");
    }

    static TestSection section(String name) {
        var section = new TestSection();
        section.setSkill(Skill.LISTENING);
        section.setPartCode("LISTENING_PART_1");
        section.setTitle(name);
        section.setContent(new SectionContent("Đoạn văn " + name, "Lời thoại"));
        section.addMedia(new MediaAsset(MediaKind.AUDIO, "media/x/" + name, "audio/mpeg", 7L));
        for (String part : List.of("first", "second")) {
            var group = new QuestionGroup();
            group.setQuestionType(QuestionType.MCQ_SINGLE);
            group.setContent(new GroupContent(part, List.of(new Option("A", "Có")), "Kín"));
            for (int number = 1; number <= 2; number++) {
                var question = new Question();
                question.setNumber(number);
                question.setPrompt(new QuestionPrompt("Câu " + number, null));
                question.setAnswerKey(new AnswerKey(List.of("A")));
                question.setExplanation(new Explanation("Vì thế", "Because"));
                question.setPoints(BigDecimal.ONE);
                group.addQuestion(question);
            }
            section.addGroup(group);
        }
        return section;
    }

    private UUID saved() {
        var test = new ExamTest();
        test.setExamCode(ExamCode.VSTEP);
        test.setKind(TestKind.SKILL);
        test.setTitle("Đề nghe số 1");
        test.setSourceType(SourceType.COMMUNITY);
        test.setCreatedBy(UUID.randomUUID());
        test.replaceSections(List.of(section("one"), section("two")));
        return tests.save(test).getId();
    }

    @Test
    void storesAndReadsTheWholeTree() {
        UUID id = saved();
        transaction.executeWithoutResult(status -> {
            var test = tests.findLockedById(id).orElseThrow();
            assertThat(test.getStatus()).isEqualTo(TestStatus.DRAFT);
            assertThat(test.getTitle()).isEqualTo("Đề nghe số 1");
            assertThat(test.getSections())
                    .extracting(TestSection::getTitle)
                    .containsExactly("one", "two");
            var section = test.getSections().get(1);
            assertThat(section.getContent())
                    .isEqualTo(new SectionContent("Đoạn văn two", "Lời thoại"));
            assertThat(section.getMedia())
                    .extracting(MediaAsset::getObjectKey)
                    .containsExactly("media/x/two");
            assertThat(section.getGroups())
                    .extracting(QuestionGroup::getContent)
                    .extracting(GroupContent::text)
                    .containsExactly("first", "second");
            var group = section.getGroups().get(1);
            assertThat(group.getContent().options()).containsExactly(new Option("A", "Có"));
            assertThat(group.getQuestions()).extracting(Question::getNumber).containsExactly(1, 2);
            var question = group.getQuestions().get(1);
            assertThat(question.getPrompt()).isEqualTo(new QuestionPrompt("Câu 2", null));
            assertThat(question.getAnswerKey()).isEqualTo(new AnswerKey(List.of("A")));
            assertThat(question.getExplanation()).isEqualTo(new Explanation("Vì thế", "Because"));
            assertThat(question.getPoints()).isEqualByComparingTo("1");
        });
        assertThat(media.existsByObjectKey("media/x/two")).isTrue();
        assertThat(media.existsByObjectKey("media/x/three")).isFalse();
    }

    @Test
    void replacingSectionsReusesTheirOrder() {
        UUID id = saved();
        List<Integer> before = rows();
        transaction.executeWithoutResult(status -> {
            var test = tests.findLockedById(id).orElseThrow();
            test.replaceSections(List.of());
            tests.flush();
            test.replaceSections(List.of(section("three"), section("four")));
        });
        assertThat(rows()).isEqualTo(before);
        assertThat(
                        jdbc.queryForList(
                                "SELECT title FROM content.section WHERE test_id = ? ORDER BY order_index",
                                String.class,
                                id))
                .containsExactly("three", "four");
    }

    private List<Integer> rows() {
        return List.of("section", "question_group", "question", "media_asset").stream()
                .map(table ->
                        jdbc.queryForObject("SELECT count(*) FROM content." + table, Integer.class))
                .toList();
    }
}
