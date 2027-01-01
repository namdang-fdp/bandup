package com.bandup.modules.practice.attempt;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.practice.PracticeApiTestBase;

import jakarta.persistence.EntityManagerFactory;

import org.hibernate.SessionFactory;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import tools.jackson.databind.JsonNode;

import java.time.Duration;
import java.util.List;

class AttemptHistoryTest extends PracticeApiTestBase {
    @Autowired EntityManagerFactory factory;

    private JsonNode list(String query) {
        var reply = api.send("GET", ATTEMPTS + query, "learner", null);
        assertThat(reply.status()).as(query).isEqualTo(200);
        return reply.body();
    }

    private List<String> ids(String query) {
        return list(query).path("data").valueStream().map(PracticeApiTestBase::id).toList();
    }

    /** Tests that publish the same event twice may leave one behind. */
    @BeforeEach
    void forgetEventsOfOtherTests() {
        jdbc.update("DELETE FROM platform.event_publication");
    }

    @Test
    void filtersAndPaginates() {
        String reading = published(vstep(TestKind.PART, Skill.READING).put("title", "Đọc 1"));
        String full = published(vstep(TestKind.FULL, null).put("title", "Đủ bốn kỹ năng"));
        String done = id(started("learner", reading, "READING"));
        post("learner", done, "submit");
        String left = id(started("learner", full, "READING"));
        post("learner", left, "abandon");
        String open = id(started("learner", full, "LISTENING"));
        started("stranger", reading, "READING");
        jdbc.update("UPDATE content.test SET status = 'ARCHIVED' WHERE id = ?::uuid", reading);

        assertThat(ids("")).containsExactly(open, left, done);
        assertThat(ids("?status=IN_PROGRESS")).containsExactly(open);
        assertThat(ids("?status=IN_PROGRESS&status=GRADED")).containsExactly(open, done);
        assertThat(ids("?status=")).containsExactly(open, left, done);
        assertThat(ids("?testId=" + full)).containsExactly(open, left);
        assertThat(ids("?skill=READING")).containsExactly(left, done);
        assertThat(ids("?skill=READING&status=GRADED&testId=" + reading)).containsExactly(done);
        assertThat(ids("?skill=LISTENING&status=GRADED")).isEmpty();
        jdbc.update("UPDATE practice.attempt SET mode = 'MOCK_EXAM' WHERE id = ?::uuid", left);
        assertThat(ids("?mode=MOCK_EXAM")).containsExactly(left);
        assertThat(ids("?mode=PRACTICE")).containsExactly(open, done);

        var second = list("?page=1&size=2");
        assertThat(second.path("meta").toString()).isEqualTo("{\"page\":1,\"size\":2,\"total\":3}");
        var oldest = second.at("/data/0");
        assertThat(oldest.path("testTitle").asString()).isEqualTo("Đọc 1");
        assertThat(oldest.path("partCodes").toString()).isEqualTo("[\"READING_PASSAGE_1\"]");
        assertThat(oldest.path("scores").size()).isEqualTo(1);
        assertThat(oldest.at("/scores/0/maxScore").asInt()).isEqualTo(10);
        assertThat(list("?status=IN_PROGRESS").at("/data/0/scores").isEmpty()).isTrue();

        for (String bad :
                List.of(
                        "size=101",
                        "size=0",
                        "page=-1",
                        "status=DONE",
                        "status=GRADED&status=DONE",
                        "testId=x"))
            assertThat(api.send("GET", ATTEMPTS + "?" + bad, "learner", null).status())
                    .as(bad)
                    .isEqualTo(400);
        assertThat(api.send("GET", ATTEMPTS, null, null).status()).isEqualTo(401);
    }

    private long statements() {
        // Those of modules that hear of a submitted attempt would be counted too.
        await().atMost(Duration.ofSeconds(20))
                .until(() ->
                        jdbc.queryForObject(
                                        "SELECT count(*) FROM platform.event_publication"
                                                + " WHERE status IN ('PUBLISHED', 'PROCESSING')"
                                                + " AND event_type LIKE '%AttemptSubmittedEvent'",
                                        Integer.class)
                                == 0);
        var statistics = factory.unwrap(SessionFactory.class).getStatistics();
        statistics.setStatisticsEnabled(true);
        try {
            // The study clock asks for due timers every second and is counted too. It only ever
            // adds.
            long fewest = Long.MAX_VALUE;
            for (int i = 0; i < 3; i++) {
                statistics.clear();
                list("?size=100");
                fewest = Math.min(fewest, statistics.getPrepareStatementCount());
            }
            return fewest;
        } finally {
            statistics.setStatisticsEnabled(false);
        }
    }

    @Test
    void costsTheSameForManyAttempts() {
        for (int i = 0; i < 2; i++) take();
        long few = statements();
        for (int i = 0; i < 6; i++) take();
        assertThat(ids("?size=100")).hasSize(8);
        assertThat(statements()).isEqualTo(few);
    }

    private void take() {
        String test = published(vstep(TestKind.PART, Skill.READING));
        post("learner", id(started("learner", test, "READING")), "submit");
    }
}
