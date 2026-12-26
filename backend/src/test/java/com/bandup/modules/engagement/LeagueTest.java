package com.bandup.modules.engagement;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.awaitility.Awaitility.await;

import com.bandup.modules.community.event.FriendshipChangedEvent;
import com.bandup.modules.engagement.dto.response.LeagueResponse;
import com.bandup.modules.engagement.dto.response.LeagueResponse.Row;
import com.bandup.modules.engagement.enumType.LeagueState;
import com.bandup.modules.engagement.service.LeagueService;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.stream.IntStream;

class LeagueTest extends HabitTestBase {
    static final LocalDate MONDAY = LocalDate.of(2026, 3, 2);
    static final Instant WEDNESDAY = Instant.parse("2026-03-04T05:00:00Z");

    /** Four in the morning after the week, in Vietnam. */
    static final Instant CLOSING = Instant.parse("2026-03-08T21:00:00Z");

    static final String RESULTS =
            "SELECT p.monday || ' ' || u.display_name || ' ' || p.xp || ' ' || p.rank || ' ' || p.outcome"
                    + " FROM engagement.league_place p JOIN identity.app_user u ON u.id = p.user_id"
                    + " WHERE p.rank IS NOT NULL ORDER BY 1";

    @Autowired LeagueService league;
    @Autowired ApplicationEventPublisher events;
    @Autowired TransactionTemplate transaction;
    final Map<String, UUID> ids = new HashMap<>();

    @BeforeEach
    void clearLeague() {
        for (String table : List.of("league_place", "league_member", "league_week", "friend_pair"))
            jdbc.update("DELETE FROM engagement." + table);
        jdbc.update("DELETE FROM platform.event_publication");
        ids.clear();
    }

    /** A visible learner. */
    UUID person(String name) {
        return ids.computeIfAbsent(
                name,
                key -> {
                    var id = UUID.randomUUID();
                    jdbc.update(
                            "INSERT INTO identity.app_user"
                                    + " (id, auth_user_id, display_name, status, created_at, updated_at, handle, visible)"
                                    + " VALUES (?, ?, ?, 'ACTIVE', now(), now(), ?, true)",
                            id,
                            key,
                            key,
                            key + "-page");
                    return id;
                });
    }

    void show(String name, boolean visible) {
        jdbc.update("UPDATE identity.app_user SET visible = ? WHERE id = ?", visible, person(name));
    }

    void xp(String name, LocalDate day, int xp) {
        jdbc.update(
                "INSERT INTO engagement.daily_activity"
                        + " (id, user_id, activity_date, minutes, reviews_done, exercises_done, goal_met, updated_at, xp)"
                        + " VALUES (gen_random_uuid(), ?, ?, 1, 1, 0, false, now(), ?)"
                        + " ON CONFLICT (user_id, activity_date) DO UPDATE SET xp = excluded.xp",
                person(name),
                day,
                xp);
    }

    LeagueResponse join(String name) {
        return league.join(person(name), WEDNESDAY);
    }

    LeagueResponse look(String name) {
        return league.get(person(name), WEDNESDAY);
    }

    /** Five who take part, "a" with 50 XP down to "e" with 10. */
    void five() {
        for (int i = 0; i < 5; i++) {
            String name = "abcde".substring(i, i + 1);
            xp(name, MONDAY.plusDays(1), 50 - i * 10);
            join(name);
        }
    }

    void divisions(String division) {
        jdbc.update("UPDATE engagement.league_member SET division = ?", division);
    }

    String division(String name) {
        return jdbc.queryForObject(
                "SELECT division FROM engagement.league_member WHERE user_id = ?",
                String.class,
                person(name));
    }

    List<String> results() {
        return jdbc.queryForList(RESULTS, String.class);
    }

    static List<String> rows(List<Row> rows) {
        return rows.stream()
                .map(row -> row.rank() + " " + row.displayName() + " " + row.xp())
                .toList();
    }

    void pair(String one, String other, boolean friends, boolean blocked, int revision) {
        var a = person(one);
        var b = person(other);
        league.changeFriendship(
                a.compareTo(b) < 0 ? a : b, a.compareTo(b) < 0 ? b : a, friends, blocked, revision);
    }

    void atOnce(int times, Runnable call) throws Exception {
        try (var pool = Executors.newFixedThreadPool(times)) {
            for (var result :
                    pool.invokeAll(
                            Collections.nCopies(
                                    times,
                                    (Callable<Void>)
                                            () -> {
                                                call.run();
                                                return null;
                                            }))) result.get();
        }
    }

    @Test
    void theFifthLearnerOpensTheLeague() {
        for (String name : List.of("a", "b", "c")) join(name);
        var fourth = join("d");
        assertThat(fourth.state()).isEqualTo(LeagueState.WAITING);
        assertThat(fourth.missing()).isEqualTo(1);
        assertThat(fourth.board()).isEmpty();
        xp("e", MONDAY, 20);
        assertThat(rows(join("e").board()))
                .containsExactly("1 e 20", "2 a 0", "2 b 0", "2 c 0", "2 d 0");
        assertThat(look("a").state()).isEqualTo(LeagueState.OPEN);
        assertThat(look("a").missing()).isNull();
    }

    @Test
    void someoneShowingThemselvesAgainCanBeTheFifth() {
        for (String name : List.of("a", "b", "c", "d")) join(name);
        jdbc.update("INSERT INTO engagement.league_member VALUES (?, 'GOLD', now())", person("e"));
        show("e", false);
        assertThat(look("a").missing()).isEqualTo(1);
        show("e", true);
        league.settle(WEDNESDAY);
        assertThat(look("e").board()).hasSize(5);
    }

    @Test
    void hidingLeavesTheBoardAtOnceAndComingBackKeepsThePlace() {
        five();
        join("f");
        show("b", false);
        assertThat(rows(look("a").board()))
                .containsExactly("1 a 50", "2 c 30", "3 d 20", "4 e 10", "5 f 0");
        var hidden = look("b");
        assertThat(hidden.state()).isEqualTo(LeagueState.HIDDEN);
        assertThat(hidden.board()).isEmpty();
        assertThat(hidden.friends()).isEmpty();
        assertThatThrownBy(() -> join("b")).hasMessageContaining("public page");
        show("c", false);
        var tooFew = look("a");
        assertThat(tooFew.state()).isEqualTo(LeagueState.WAITING);
        assertThat(tooFew.missing()).isEqualTo(1);
        assertThat(tooFew.board()).isEmpty();
        show("b", true);
        show("c", true);
        assertThat(rows(look("b").board())).startsWith("1 a 50", "2 b 40", "3 c 30").hasSize(6);
    }

    @Test
    void closingAgainOrTwiceAtOnceChangesNothing() throws Exception {
        five();
        divisions("SILVER");
        league.settle(CLOSING.minusSeconds(1));
        assertThat(results()).isEmpty();
        atOnce(8, () -> league.settle(CLOSING));
        var expected =
                List.of(
                        "2026-03-02 a 50 1 UP",
                        "2026-03-02 b 40 2 STAY",
                        "2026-03-02 c 30 3 STAY",
                        "2026-03-02 d 20 4 STAY",
                        "2026-03-02 e 10 5 DOWN");
        assertThat(results()).isEqualTo(expected);
        assertThat(division("a")).isEqualTo("GOLD");
        assertThat(division("b")).isEqualTo("SILVER");
        assertThat(division("e")).isEqualTo("BRONZE");
        // Answers that arrive after the end.
        xp("e", MONDAY.plusDays(2), 200);
        league.settle(CLOSING.plusSeconds(300));
        assertThat(results()).isEqualTo(expected);
        assertThat(division("e")).isEqualTo("BRONZE");
        var next = league.get(person("a"), CLOSING.plusSeconds(300));
        assertThat(next.lastWeek().toString()).isEqualTo("LastWeek[rank=1, xp=50, outcome=UP]");
        assertThat(next.state()).isEqualTo(LeagueState.OPEN);
        assertThat(next.board()).allMatch(row -> row.xp() == 0);
        assertThat(habitRows("league_week WHERE closed_at IS NULL")).isEqualTo(1);
    }

    @Test
    void answersOfTheWeekCountUntilItCloses() {
        five();
        var sunday = Instant.parse("2026-03-08T17:00:00Z");
        xp("e", MONDAY.plusDays(6), 100);
        xp("e", MONDAY.plusDays(7), 200);
        league.settle(sunday);
        var mine = league.get(person("e"), sunday);
        assertThat(mine.settling()).isTrue();
        assertThat(mine.endsAt()).isEqualTo(sunday);
        assertThat(rows(mine.board())).startsWith("1 e 110");
        // Someone new does not get into a week that is over.
        assertThat(league.join(person("late"), sunday).state()).isEqualTo(LeagueState.PLACING);
        league.settle(CLOSING);
        assertThat(rows(league.get(person("late"), CLOSING).board()))
                .startsWith("1 e 200")
                .hasSize(6);
    }

    @Test
    void aHiddenLearnerAndASmallGroupGetNoResult() {
        five();
        join("f");
        divisions("SILVER");
        show("a", false);
        league.settle(CLOSING);
        assertThat(results())
                .containsExactly(
                        "2026-03-02 b 40 1 UP",
                        "2026-03-02 c 30 2 STAY",
                        "2026-03-02 d 20 3 STAY",
                        "2026-03-02 e 10 4 STAY",
                        "2026-03-02 f 0 5 DOWN");
        assertThat(division("a")).isEqualTo("SILVER");
        for (String name : List.of("b", "c", "d", "e")) xp(name, MONDAY.plusDays(8), 10);
        show("c", false);
        show("b", false);
        league.settle(CLOSING.plusSeconds(7 * 86400));
        assertThat(results()).as("nothing new").hasSize(5);
    }

    @Test
    void aWeekWithoutStudyingEndsTakingPart() {
        five();
        // Joined on Wednesday, so this was not a whole week.
        join("f");
        league.settle(CLOSING);
        assertThat(habitRows("league_member WHERE joined_at IS NOT NULL")).isEqualTo(6);
        xp("a", MONDAY.plusDays(8), 10);
        var second = CLOSING.plusSeconds(7 * 86400);
        league.settle(second);
        assertThat(habitRows("league_member WHERE joined_at IS NOT NULL")).isEqualTo(1);
        var out = league.get(person("b"), second);
        assertThat(out.state()).isEqualTo(LeagueState.OUT);
        assertThat(out.division()).isNotNull();
        assertThat(out.lastWeek().rank()).isEqualTo(2);
    }

    @Test
    void aLongPauseOfTheServerSkipsWeeks() {
        five();
        league.settle(CLOSING.plusSeconds(21 * 86400));
        assertThat(results()).hasSize(5);
        assertThat(
                        jdbc.queryForList(
                                "SELECT monday::text FROM engagement.league_week ORDER BY 1",
                                String.class))
                .containsExactly("2026-03-02", "2026-03-30");
        assertThat(league.get(person("a"), CLOSING.plusSeconds(21 * 86400)).lastWeek()).isNull();
    }

    @Test
    void leavingIsAtOnceAndKeepsTheDivision() {
        five();
        join("f");
        divisions("GOLD");
        var left = league.leave(person("a"), WEDNESDAY);
        assertThat(left.state()).isEqualTo(LeagueState.OUT);
        assertThat(left.board()).isEmpty();
        assertThat(rows(look("b").board())).startsWith("1 b 40").hasSize(5);
        assertThat(rows(join("a").board())).startsWith("1 a 50").hasSize(6);
        assertThat(division("a")).isEqualTo("GOLD");
        assertThat(league.leave(person("never"), WEDNESDAY).state()).isEqualTo(LeagueState.OUT);
    }

    @Test
    void aFullGroupTakesNobodyMoreEvenAtOnce() throws Exception {
        for (int i = 0; i < 29; i++) join("p" + i);
        var last = new ArrayList<>(List.of("x", "y", "z"));
        last.forEach(this::person);
        try (var pool = Executors.newFixedThreadPool(3)) {
            for (var result :
                    pool.invokeAll(
                            last.stream()
                                    .map(name -> (Callable<LeagueResponse>) () -> join(name))
                                    .toList())) result.get();
        }
        assertThat(habitRows("league_place")).isEqualTo(30);
        var states = last.stream().map(name -> look(name).state()).toList();
        assertThat(states)
                .containsExactlyInAnyOrder(
                        LeagueState.OPEN, LeagueState.PLACING, LeagueState.PLACING);
        IntStream.range(0, 29).forEach(i -> xp("p" + i, MONDAY, i + 1));
        last.forEach(name -> xp(name, MONDAY, 100));
        league.settle(CLOSING);
        assertThat(habitRows("league_place WHERE monday = '2026-03-09'")).isEqualTo(32);
        assertThat(habitRows("league_place WHERE monday = '2026-03-09' AND group_no = 0"))
                .isEqualTo(16);
        // The best of the week before are together.
        assertThat(league.get(person("x"), CLOSING).board().stream().map(Row::displayName))
                .contains("x", "y", "z", "p28")
                .doesNotContain("p0");
    }

    @Test
    void learnersWhoBlockedEachOtherSeeNoTraceOfIt() {
        five();
        join("f");
        pair("a", "c", false, true, 1);
        assertThat(rows(look("c").board()))
                .containsExactly("1 b 40", "2 c 30", "3 d 20", "4 e 10", "5 f 0");
        assertThat(rows(look("a").board()))
                .containsExactly("1 a 50", "2 b 40", "3 d 20", "4 e 10", "5 f 0");
        assertThat(look("b").board()).hasSize(6);
        // Who really goes up does not depend on who is looking.
        assertThat(look("c").board()).noneMatch(row -> row.outcome().name().equals("UP"));
        pair("a", "c", false, false, 2);
        assertThat(look("c").board()).hasSize(6);
    }

    @Test
    void friendsAreShownWithoutTakingPart() {
        xp("a", MONDAY, 10);
        xp("b", MONDAY.plusDays(2), 30);
        xp("b", MONDAY.minusDays(1), 99);
        pair("a", "b", true, false, 1);
        pair("a", "c", true, false, 1);
        pair("b", "c", true, false, 1);
        var mine = look("a");
        assertThat(mine.state()).isEqualTo(LeagueState.OUT);
        assertThat(rows(mine.friends())).containsExactly("1 b 30", "2 a 10", "3 c 0");
        assertThat(mine.friends()).allMatch(row -> row.division() == null && row.outcome() == null);
        assertThat(mine.friends().get(1).me()).isTrue();
        show("b", false);
        assertThat(rows(look("a").friends())).containsExactly("1 a 10", "2 c 0");
        pair("a", "c", false, true, 2);
        assertThat(rows(look("a").friends())).containsExactly("1 a 10");
    }

    @Test
    void friendEventsMayComeTwiceLateOrInAnyOrder() {
        var a = person("a");
        var b = person("b");
        var first = a.compareTo(b) < 0 ? a : b;
        var second = a.compareTo(b) < 0 ? b : a;
        var all = new ArrayList<FriendshipChangedEvent>();
        // Each delivery has an id of its own, as Modulith mixes up equal events that run at once.
        for (int revision : List.of(1, 1, 2, 2, 3, 3, 4, 4))
            all.add(
                    new FriendshipChangedEvent(
                            UUID.randomUUID(),
                            first,
                            second,
                            revision % 2 == 0,
                            revision == 3,
                            revision));
        for (int round = 0; round < 3; round++) {
            Collections.shuffle(all);
            jdbc.update("DELETE FROM engagement.friend_pair");
            for (var event : all)
                transaction.executeWithoutResult(status -> events.publishEvent(event));
            await().untilAsserted(() ->
                    assertThat(
                                    jdbc.queryForObject(
                                            "SELECT count(*) FROM platform.event_publication WHERE completion_date IS NULL",
                                            Integer.class))
                            .isZero());
            assertThat(habitRows("friend_pair WHERE revision = 4 AND friends AND NOT blocked"))
                    .isEqualTo(1);
        }
    }

    @Test
    void theApiIsForSignedInVisibleLearners() {
        assertThat(api.send("GET", "/league", null, null).status()).isEqualTo(401);
        assertThat(api.send("PUT", "/league/membership", null, null).status()).isEqualTo(401);
        assertThat(api.send("GET", "/league", "learner", null).data().path("state").asString())
                .isEqualTo("HIDDEN");
        var refused = api.send("PUT", "/league/membership", "learner", null);
        assertThat(refused.status()).isEqualTo(409);
        assertThat(refused.body().toString()).contains("PAGE_HIDDEN");
        jdbc.update(
                "UPDATE identity.app_user SET handle = 'learner', visible = true WHERE id = ?",
                learner);
        var joined = api.send("PUT", "/league/membership", "learner", null);
        assertThat(joined.status()).isEqualTo(200);
        assertThat(joined.data().path("division").asString()).isEqualTo("BRONZE");
        assertThat(Instant.parse(joined.data().path("endsAt").asString()))
                .isAfter(Instant.now().minusSeconds(4 * 3600));
        var left = api.send("DELETE", "/league/membership", "learner", null);
        assertThat(left.data().path("state").asString()).isEqualTo("OUT");
    }
}
