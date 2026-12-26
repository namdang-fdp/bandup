package com.bandup.modules.engagement;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.bandup.modules.practice.event.SentencePracticedEvent;
import com.bandup.modules.room.event.FocusFinishedEvent;
import com.bandup.modules.room.event.RoomInvitedEvent;
import com.bandup.modules.room.event.StudyReminderEvent;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.transaction.support.TransactionTemplate;

import tools.jackson.databind.JsonNode;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.UUID;

/** What study rooms bring into the bell and the streak. */
class RoomNewsTest extends HabitTestBase {
    static final ZoneId HOME = ZoneId.of("Asia/Ho_Chi_Minh");

    @Autowired ApplicationEventPublisher events;
    @Autowired TransactionTemplate transaction;

    @BeforeEach
    void forgetEventsOfOtherTests() {
        jdbc.update("DELETE FROM platform.event_publication");
    }

    /**
     * Twice, as every event may arrive again. Two equal ones at once would confuse the registry.
     */
    void publish(Object event) {
        for (int copy = 0; copy < 2; copy++) {
            transaction.executeWithoutResult(status -> events.publishEvent(event));
            await().atMost(Duration.ofSeconds(10))
                    .until(() ->
                            jdbc.queryForObject(
                                            "SELECT count(*) FROM platform.event_publication"
                                                    + " WHERE listener_id LIKE '%engagement%'",
                                            Integer.class)
                                    == 0);
        }
    }

    void focused(LocalDate day, String from, Duration length) {
        var start = day.atTime(LocalTime.parse(from)).atZone(HOME).toInstant();
        publish(new FocusFinishedEvent(UUID.randomUUID(), learner, start, start.plus(length)));
    }

    JsonNode news() {
        return api.send("GET", "/notifications", "learner", null).data();
    }

    @Test
    void anInvitationNamesTheRoomAndTheFriend() {
        var ends = Instant.parse("2027-01-04T10:00:00Z");
        var room = UUID.randomUUID();
        publish(
                new RoomInvitedEvent(
                        UUID.randomUUID(),
                        learner,
                        room,
                        "Night owls",
                        UUID.randomUUID(),
                        "Binh",
                        ends));
        assertThat(news()).hasSize(1);
        var one = news().get(0);
        assertThat(one.path("type").asString()).isEqualTo("ROOM_INVITATION");
        assertThat(one.path("roomId").asString()).isEqualTo(room.toString());
        assertThat(one.path("roomName").asString()).isEqualTo("Night owls");
        assertThat(one.path("personName").asString()).isEqualTo("Binh");
        assertThat(Instant.parse(one.path("endsAt").asString())).isEqualTo(ends);
        assertThat(one.path("title").isNull()).isTrue();
        assertThat(api.send("GET", "/notifications", "stranger", null).data()).isEmpty();
    }

    @Test
    void aReminderNamesTheStudyTime() {
        var starts = Instant.parse("2027-01-04T10:00:00Z");
        publish(
                new StudyReminderEvent(
                        UUID.randomUUID(),
                        learner,
                        UUID.randomUUID(),
                        "Night owls",
                        UUID.randomUUID(),
                        "Reading",
                        starts));
        assertThat(news()).hasSize(1);
        var one = news().get(0);
        assertThat(one.path("type").asString()).isEqualTo("STUDY_REMINDER");
        assertThat(one.path("title").asString()).isEqualTo("Reading");
        assertThat(Instant.parse(one.path("startsAt").asString())).isEqualTo(starts);
        assertThat(one.path("personName").isNull()).isTrue();
    }

    @Test
    void focusKeepsTheStreakButGivesNeitherMinutesNorXp() {
        moveTo(HOME.getId());
        var today = LocalDate.now(HOME);
        focused(today.minusDays(1), "09:00", Duration.ofMinutes(25));
        focused(today, "00:00", Duration.ofMinutes(25));
        var habit = habit("learner");
        assertThat(habit.path("streak").asInt()).isEqualTo(2);
        assertThat(habit.path("minutesToday").asInt()).isZero();
        assertThat(jdbc.queryForObject("SELECT xp FROM engagement.xp_total", Integer.class))
                .isZero();
        assertThat(habitRows("activity")).isEqualTo(2);
        assertThat(habitRows("xp_item")).isZero();
    }

    @Test
    void aDayNeedsFiveMinutesOfFocus() {
        moveTo(HOME.getId());
        var today = LocalDate.now(HOME);
        focused(today.minusDays(1), "09:00", Duration.ofMinutes(3));
        assertThat(habitRows("daily_activity")).isZero();
        focused(today.minusDays(1), "10:00", Duration.ofMinutes(2));
        assertThat(habitRows("daily_activity")).isEqualTo(1);
    }

    @Test
    void focusOverMidnightBelongsToBothDays() {
        moveTo(HOME.getId());
        var today = LocalDate.now(HOME);
        focused(today.minusDays(2), "23:50", Duration.ofMinutes(25));
        assertThat(
                        jdbc.queryForList(
                                "SELECT seconds FROM engagement.activity ORDER BY activity_date",
                                Integer.class))
                .containsExactly(600, 900);
        assertThat(habitRows("daily_activity")).isEqualTo(2);
    }

    @Test
    void wordsOnADayOfFocusCountAsBefore() {
        moveTo(HOME.getId());
        var now = Instant.now();
        focused(LocalDate.now(HOME), "00:00", Duration.ofMinutes(30));
        publish(
                new SentencePracticedEvent(
                        UUID.randomUUID(),
                        learner,
                        UUID.randomUUID(),
                        1,
                        "DICTATION",
                        60_000,
                        now));
        var habit = habit("learner");
        assertThat(habit.path("minutesToday").asInt()).isEqualTo(1);
        assertThat(habit.path("streak").asInt()).isEqualTo(1);
        assertThat(
                        jdbc.queryForObject(
                                "SELECT exercises_done FROM engagement.daily_activity",
                                Integer.class))
                .isEqualTo(1);
    }
}
