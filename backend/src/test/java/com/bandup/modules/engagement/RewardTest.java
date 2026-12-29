package com.bandup.modules.engagement;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.engagement.enumType.ActivitySource;
import com.bandup.modules.engagement.service.ActivityService;
import com.bandup.modules.engagement.service.ActivityService.Piece;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.stream.IntStream;

/** What studying earns in billing. */
class RewardTest extends HabitTestBase {
    static final LocalDate TODAY = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));

    @Autowired ActivityService activities;

    @BeforeEach
    void clearUses() {
        for (String table : List.of("feature_hold", "bonus_use"))
            jdbc.update("DELETE FROM billing." + table);
    }

    /** Every day up to yesterday. */
    void studiedBefore(int days) {
        for (int ago = days; ago >= 1; ago--) studied(TODAY.minusDays(ago), 10, 10);
    }

    void studyNow() {
        activities.record(
                ActivitySource.WORDS,
                UUID.randomUUID(),
                learner,
                List.of(new Piece(Instant.now(), 6000, 1, UUID.randomUUID().toString(), 1)));
    }

    List<String> earned(String feature) {
        return jdbc.queryForList(
                "SELECT source FROM billing.bonus_use WHERE feature_code = ? AND user_id = ?"
                        + " ORDER BY source",
                String.class,
                feature,
                learner);
    }

    List<String> passes() {
        return earned("SPEAKING_FAST_PASS");
    }

    @Test
    void threeDaysInARowEarnAPassOnce() {
        studiedBefore(1);
        studyNow();
        assertThat(passes()).isEmpty();
        studied(TODAY.minusDays(2), 10, 10);
        studyNow();
        studyNow();
        assertThat(passes()).containsExactly("STREAK:" + TODAY.minusDays(2) + ":3");
    }

    @Test
    void aLongStreakEarnsTheLatestMilestoneOnly() {
        studiedBefore(10);
        studyNow();
        assertThat(passes()).containsExactly("STREAK:" + TODAY.minusDays(10) + ":9");
    }

    @Test
    void manyEventsAtOnceEarnOnePass() throws Exception {
        studiedBefore(2);
        Callable<Void> study =
                () -> {
                    studyNow();
                    return null;
                };
        try (var pool = Executors.newFixedThreadPool(8)) {
            var all = pool.invokeAll(IntStream.range(0, 8).mapToObj(i -> study).toList());
            for (var one : all) one.get();
        }
        assertThat(passes()).hasSize(1);
    }
}
