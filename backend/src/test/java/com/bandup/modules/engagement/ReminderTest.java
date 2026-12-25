package com.bandup.modules.engagement;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.when;

import com.bandup.infrastructure.auth.BetterAuthAdapter;
import com.bandup.infrastructure.auth.BetterAuthAdapter.ReminderMail;
import com.bandup.modules.engagement.service.ReminderService;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CompletableFuture;

class ReminderTest extends HabitTestBase {
    /** 20:02 on a Wednesday in Vietnam. */
    static final Instant NOW = Instant.parse("2026-03-04T13:02:00Z");

    static final Instant DUE = Instant.parse("2026-03-04T13:00:00Z");
    static final LocalDate TODAY = LocalDate.of(2026, 3, 4);

    @Autowired ReminderService reminders;
    @Autowired BetterAuthAdapter auth;
    final List<ReminderMail> sent = new ArrayList<>();

    @BeforeEach
    void wantsReminders() {
        assertThat(save("learner", 20, true, "20:00").status()).isEqualTo(200);
        wait(DUE.minusSeconds(86_400), DUE);
        when(auth.remind(any())).thenAnswer(call -> sent.add(call.getArgument(0)));
    }

    void wait(Instant since, Instant next) {
        jdbc.update(
                "UPDATE engagement.goal_setting SET reminder_since = ?, next_reminder_at = ?",
                Timestamp.from(since),
                Timestamp.from(next));
    }

    void run(Instant now) {
        reminders.prepare(now);
        reminders.send(now);
    }

    List<String> statuses() {
        return jdbc.queryForList(
                "SELECT kind || ' ' || status FROM engagement.reminder ORDER BY reminder_date",
                String.class);
    }

    @Test
    void remindsOnceADayAndSaysWhereTheLearnerStands() {
        studied(TODAY.minusDays(1), 20, 20);
        studied(TODAY.minusDays(2), 20, 20);
        run(DUE.minusSeconds(1));
        assertThat(sent).isEmpty();
        run(NOW);
        run(NOW);
        wait(DUE.minusSeconds(86_400), DUE);
        run(NOW.plusSeconds(300));
        assertThat(sent).hasSize(1);
        var mail = sent.getFirst();
        assertThat(mail)
                .usingRecursiveComparison()
                .ignoringFields("id", "token")
                .isEqualTo(
                        new ReminderMail(
                                null,
                                "learner",
                                "learner",
                                "vi",
                                "STREAK_RISK",
                                2,
                                0,
                                20,
                                "20:00",
                                null));
        assertThat(mail.token())
                .isEqualTo(
                        jdbc.queryForObject(
                                "SELECT unsubscribe_token FROM engagement.goal_setting",
                                String.class));
        assertThat(statuses()).containsExactly("STREAK_RISK SENT");
        run(NOW.plusSeconds(86_400));
        assertThat(sent).hasSize(2);
        assertThat(sent.get(1).id()).isNotEqualTo(mail.id());
    }

    /** JobRunr starts two runs together when it catches up. */
    @Test
    void twoRunsAtOnceSendOneMail() {
        reset(auth);
        when(auth.remind(any()))
                .thenAnswer(call -> {
                    Thread.sleep(300);
                    return sent.add(call.getArgument(0));
                });
        reminders.prepare(NOW);
        CompletableFuture.allOf(
                        CompletableFuture.runAsync(() -> reminders.send(NOW)),
                        CompletableFuture.runAsync(() -> reminders.send(NOW)))
                .join();
        assertThat(sent).hasSize(1);
    }

    @Test
    void saysNothingOnceTheGoalIsMet() {
        studied(TODAY, 20, 20);
        run(NOW);
        assertThat(statuses()).isEmpty();
    }

    @Test
    void looksAgainRightBeforeSending() {
        reminders.prepare(NOW);
        studied(TODAY, 20, 20);
        reminders.send(NOW);
        assertThat(statuses()).containsExactly("START SKIPPED");
        assertThat(sent).isEmpty();
    }

    @Test
    void turningThemOffStopsOneThatWaits() {
        reminders.prepare(NOW);
        save("learner", 20, false, "20:00");
        reminders.send(NOW);
        assertThat(statuses()).containsExactly("START SKIPPED");
        assertThat(sent).isEmpty();
    }

    /** The mail may have left before the answer got lost, so the same id goes out again. */
    @Test
    void triesAgainWithTheSameIdUntilItIsTooLate() {
        List<ReminderMail> tried = new ArrayList<>();
        reset(auth);
        when(auth.remind(any()))
                .thenAnswer(call -> {
                    tried.add(call.getArgument(0));
                    throw new IllegalStateException("down");
                });
        run(NOW);
        run(NOW.plusSeconds(300));
        assertThat(tried).hasSize(2);
        assertThat(tried.get(1)).isEqualTo(tried.get(0));
        assertThat(statuses()).containsExactly("START SCHEDULED");
        reset(auth);
        when(auth.remind(any())).thenAnswer(call -> sent.add(call.getArgument(0)));
        run(NOW.plusSeconds(600));
        assertThat(sent).containsExactly(tried.getFirst());
        assertThat(statuses()).containsExactly("START SENT");
    }

    @Test
    void neverSendsLate() {
        reminders.prepare(NOW);
        reminders.send(DUE.plusSeconds(7200));
        assertThat(statuses()).containsExactly("START FAILED");
        // The application was down all evening.
        wait(DUE, DUE.plusSeconds(86_400));
        run(DUE.plusSeconds(86_400 + 7200));
        assertThat(statuses()).hasSize(1);
        assertThat(sent).isEmpty();
    }

    @Test
    void followsTheLearnerToAnotherZone() {
        moveTo("Europe/Paris");
        run(NOW);
        assertThat(sent).as("14:02 in Paris").isEmpty();
        run(Instant.parse("2026-03-04T19:01:00Z"));
        assertThat(sent).hasSize(1);
    }

    @Test
    void stopsAfterAWeekUntilTheLearnerIsBack() {
        for (int day = 0; day < 10; day++) {
            var now = NOW.plusSeconds(86_400L * day);
            run(now);
        }
        assertThat(sent.stream().map(ReminderMail::kind))
                .containsExactly("START", "START", "START", "START", "START", "START", "LAST");
        studied(TODAY.plusDays(10), 5, 20);
        run(NOW.plusSeconds(86_400L * 10));
        assertThat(sent.getLast().kind()).isEqualTo("GOAL_UNMET");
        assertThat(sent.getLast().minutes()).isEqualTo(5);
    }

    @Test
    void leavesRoomForTheMailsPeopleWaitFor() {
        jdbc.update(
                "INSERT INTO engagement.reminder"
                        + " (id, user_id, kind, channel, status, scheduled_for, sent_at, created_at, reminder_date, streak, minutes, target_minutes)"
                        + " SELECT gen_random_uuid(), gen_random_uuid(), 'START', 'EMAIL', 'SENT', ?, ?, now(), ?, 0, 0, 20"
                        + " FROM generate_series(1, 50)",
                Timestamp.from(DUE),
                Timestamp.from(DUE),
                TODAY);
        run(NOW);
        assertThat(sent).isEmpty();
        assertThat(habitRows("reminder WHERE status = 'SKIPPED'")).isEqualTo(1);
    }

    @Test
    void anAccountWithoutMailIsSkipped() {
        reset(auth);
        when(auth.remind(any())).thenReturn(false);
        run(NOW);
        assertThat(statuses()).containsExactly("START SKIPPED");
        jdbc.update("DELETE FROM engagement.reminder");
        jdbc.update("UPDATE identity.app_user SET status = 'SUSPENDED' WHERE id = ?", learner);
        wait(DUE.minusSeconds(86_400), DUE);
        run(NOW);
        assertThat(statuses()).containsExactly("START SKIPPED");
    }
}
