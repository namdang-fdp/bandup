package com.bandup.modules.monitor;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.bandup.ApiClient;
import com.bandup.common.request.RequestObserver;
import com.bandup.common.request.RequestObserver.Call;
import com.bandup.common.request.RequestObserver.Failure;
import com.bandup.database.PostgresTestBase;
import com.bandup.infrastructure.ai.AiServiceAdapter;
import com.bandup.infrastructure.ai.AiServiceAdapter.Cost;
import com.bandup.infrastructure.ai.AiServiceAdapter.Usage;
import com.bandup.infrastructure.ai.AiServiceAdapter.UserCost;
import com.bandup.infrastructure.ai.AiUnavailableException;
import com.bandup.infrastructure.alert.DiscordAdapter;
import com.bandup.infrastructure.auth.BetterAuthAdapter;
import com.bandup.infrastructure.health.ServiceHealthAdapter;
import com.bandup.infrastructure.health.ServiceHealthAdapter.Check;
import com.bandup.infrastructure.health.ServiceHealthAdapter.State;
import com.bandup.infrastructure.job.JobBoard;
import com.bandup.modules.monitor.job.MonitorJob;
import com.bandup.modules.monitor.service.AlertService;
import com.bandup.modules.monitor.service.CallCounterService;
import com.bandup.modules.monitor.service.TrafficService;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import tools.jackson.databind.JsonNode;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        // Tests run the jobs themselves.
        properties = "bandup.monitor.interval=P1D")
class MonitorTest {
    static final LocalDate TODAY = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));

    @Value("${local.server.port}")
    int port;

    @MockitoBean BetterAuthAdapter auth;
    @MockitoBean AiServiceAdapter ai;
    @MockitoBean ServiceHealthAdapter health;
    @MockitoBean DiscordAdapter discord;
    @MockitoBean JobBoard jobs;
    @Autowired JdbcTemplate jdbc;
    @Autowired CallCounterService counter;
    @Autowired RequestObserver observer;
    @Autowired TrafficService traffic;
    @Autowired AlertService alerts;
    @Autowired MonitorJob watch;
    ApiClient api;
    UUID admin;

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) throws Exception {
        PostgresTestBase.registerFresh(registry, "monitor");
    }

    @BeforeEach
    void signIn() {
        api = new ApiClient(port);
        when(auth.verify(anyString()))
                .thenAnswer(call -> {
                    String id = call.getArgument(0);
                    return new BetterAuthAdapter.Result(
                            id, id, id + "@example.test", Instant.now(), true, null);
                });
        when(jobs.counts()).thenReturn(new JobBoard.Counts(0, 0, 0, 0));
        when(health.check()).thenReturn(List.of(new Check("AUTH", State.UP, 3)));
        when(discord.configured()).thenReturn(true);
        when(discord.send(anyString(), anyString())).thenReturn(true);
        admin = me("admin");
        jdbc.update(
                "INSERT INTO identity.user_role (user_id, role_id, granted_at)"
                        + " SELECT ?, id, now() FROM identity.role WHERE code = 'ADMIN' ON CONFLICT DO NOTHING",
                admin);
        counter.flush();
        for (String table :
                List.of("route_hour", "visit", "user_day", "day_total", "failure", "alert"))
            jdbc.update("DELETE FROM monitor." + table);
    }

    UUID me(String user) {
        return UUID.fromString(
                api.send("GET", "/auth/me", user, null).data().path("id").asString());
    }

    JsonNode admin(String path) {
        var reply = api.send("GET", "/admin" + path, "admin", null);
        assertThat(reply.status()).as(path + " " + reply.body()).isEqualTo(200);
        return reply.data();
    }

    int rows(String table) {
        return jdbc.queryForObject("SELECT count(*) FROM monitor." + table, Integer.class);
    }

    ApiClient.Reply pulse(String user, String page) {
        return api.send("POST", "/pulse", user, "{\"page\":\"" + page + "\"}");
    }

    static String window(LocalDate from, LocalDate to) {
        return "?from=" + from + "&to=" + to;
    }

    @Test
    void onlyAdministratorsSeeAnyOfIt() {
        for (String path :
                List.of(
                        "/traffic/online",
                        "/traffic/days" + window(TODAY, TODAY),
                        "/traffic/hours",
                        "/traffic/pages" + window(TODAY, TODAY),
                        "/traffic/routes" + window(TODAY, TODAY),
                        "/traffic/retention",
                        "/traffic/funnel" + window(TODAY, TODAY),
                        "/traffic/failures",
                        "/people",
                        "/people/" + admin,
                        "/ai/usage" + window(TODAY, TODAY),
                        "/ai/users" + window(TODAY, TODAY),
                        "/ai/free-tier",
                        "/alerts",
                        "/system",
                        "/system/jobs")) {
            assertThat(api.send("GET", "/admin" + path, "learner", null).status())
                    .as(path)
                    .isEqualTo(403);
            assertThat(api.send("GET", "/admin" + path, null, null).status())
                    .as(path)
                    .isEqualTo(401);
            admin(path);
        }
    }

    @Test
    void aPulseSaysWhatIsOpenAndIsOneStay() {
        var learner = me("learner");
        var answer = pulse("learner", "/practice/[testId]");
        assertThat(answer.status()).isEqualTo(200);
        assertThat(answer.data().path("features").valueStream().map(JsonNode::asString))
                .contains("WRITING_GRADING", "SIGN_UP");
        jdbc.update(
                "UPDATE monitor.visit SET started_at = started_at - interval '20 seconds', seen_at = seen_at - interval '20 seconds'");
        jdbc.update("UPDATE monitor.user_day SET seen_at = seen_at - interval '20 seconds'");
        pulse("learner", "/practice/[testId]");
        assertThat(rows("visit")).isOne();
        assertThat(
                        jdbc.queryForObject(
                                "SELECT seconds FROM monitor.user_day WHERE user_id = ?",
                                Integer.class,
                                learner))
                .isBetween(19, 25);
        // Closed for an hour: another stay, and the hour does not count.
        jdbc.update("UPDATE monitor.visit SET seen_at = seen_at - interval '1 hour'");
        jdbc.update("UPDATE monitor.user_day SET seen_at = seen_at - interval '1 hour'");
        pulse("learner", "/practice/[testId]");
        assertThat(rows("visit")).isEqualTo(2);
        assertThat(jdbc.queryForObject("SELECT max(seconds) FROM monitor.user_day", Integer.class))
                .isLessThan(26);

        var online = admin("/traffic/online");
        assertThat(online.path("online").asInt()).isOne();
        assertThat(online.at("/people/0/name").asString()).isEqualTo("learner");
        assertThat(online.at("/people/0/page").asString()).isEqualTo("/practice/[testId]");
        assertThat(online.path("month").asInt()).isOne();
    }

    @Test
    void noIdAndNoAddressBecomesAPage() {
        pulse("learner", "/practice/019b4000-0000-7000-8000-000000000001");
        pulse("learner", "/u/nam2004");
        assertThat(jdbc.queryForList("SELECT page FROM monitor.visit", String.class))
                .containsExactlyInAnyOrder("/practice/[id]", "/u/[id]");
        for (String bad : List.of("practice", "/a?token=1", "/a b", "/ä", ""))
            assertThat(pulse("learner", bad).status()).as(bad).isEqualTo(400);
        assertThat(pulse(null, "/home").status()).isEqualTo(401);
    }

    @Test
    void whoManagesIsNotCounted() {
        assertThat(pulse("admin", "/admin").data().path("features").isEmpty()).isFalse();
        assertThat(rows("visit")).isZero();
        assertThat(rows("user_day")).isZero();
    }

    @Test
    void callsAreAddedUpByRoute() {
        api.send("GET", "/admin/people/" + UUID.randomUUID(), "admin", null);
        api.send("GET", "/admin/people/" + UUID.randomUUID(), "admin", null);
        api.send("GET", "/nothing/here", "admin", null);
        api.send("GET", "/nor/there", "admin", null);
        counter.flush();
        api.send("GET", "/admin/people/" + UUID.randomUUID(), "admin", null);
        counter.flush();
        counter.flush();
        var routes = admin("/traffic/routes" + window(TODAY, TODAY));
        var people =
                routes.valueStream()
                        .filter(row ->
                                row.path("route")
                                        .asString()
                                        .equals("/api/v1/admin/people/{userId}"))
                        .toList();
        assertThat(people).hasSize(1);
        assertThat(people.getFirst().path("calls").asInt()).isEqualTo(3);
        assertThat(people.getFirst().path("refused").asInt()).isEqualTo(3);
        assertThat(people.getFirst().path("p95Ms").asLong())
                .isLessThanOrEqualTo(people.getFirst().path("maxMs").asLong());
        assertThat(
                        routes.valueStream()
                                .filter(row -> row.path("route").asString().equals("(unknown)"))
                                .map(row -> row.path("calls").asInt()))
                .containsExactly(2);
    }

    private void call(int status, long ms, Failure failure) {
        observer.observe(new Call("0199-req", "GET", "/api/v1/tests", status, ms, admin, failure));
    }

    @Test
    void aFailureIsFoundByItsId() {
        call(500, 5, new Failure("IllegalStateException", "Some.where(Some.java:1)"));
        counter.flush();
        var found = admin("/traffic/failures?req=0199-req");
        assertThat(found).hasSize(1);
        assertThat(found.get(0).path("kind").asString()).isEqualTo("IllegalStateException");
        assertThat(admin("/traffic/failures?req=other")).isEmpty();
        assertThat(admin("/traffic/failures")).hasSize(1);
    }

    private void visited(UUID user, LocalDate day) {
        jdbc.update(
                "INSERT INTO monitor.user_day VALUES (?, ?, 60, ?::date + interval '5 hours') ON CONFLICT DO NOTHING",
                day,
                user,
                day.toString());
        jdbc.update(
                "INSERT INTO monitor.visit VALUES (gen_random_uuid(), ?, '/home', ?::date + interval '5 hours', ?::date + interval '5 hours 1 minute')",
                user,
                day.toString(),
                day.toString());
    }

    @Test
    void finishedDaysStayAndOldRowsGo() {
        var learner = me("learner");
        visited(learner, TODAY.minusDays(3));
        visited(learner, TODAY.minusDays(120));
        traffic.keep(Instant.now());
        traffic.keep(Instant.now());
        assertThat(rows("visit")).isOne();
        assertThat(rows("user_day")).isOne();
        jdbc.update("DELETE FROM monitor.user_day");
        jdbc.update("DELETE FROM monitor.visit");
        var days = admin("/traffic/days" + window(TODAY.minusDays(4), TODAY));
        assertThat(days).hasSize(5);
        assertThat(days.get(1).path("people").asInt()).isOne();
        assertThat(days.get(1).path("seconds").asInt()).isEqualTo(60);
        assertThat(days.get(0).path("people").asInt()).isZero();
        assertThat(
                        api.send(
                                        "GET",
                                        "/admin/traffic/days" + window(TODAY, TODAY.minusDays(1)),
                                        "admin",
                                        null)
                                .status())
                .isEqualTo(400);
    }

    @Test
    void retentionCountsWhoCameBackByTheWeekTheyJoined() {
        var learner = me("back-" + UUID.randomUUID());
        jdbc.update(
                "UPDATE identity.app_user SET created_at = now() - interval '14 days' WHERE id = ?",
                learner);
        visited(learner, TODAY.minusDays(14));
        visited(learner, TODAY);
        var weeks = admin("/traffic/retention");
        assertThat(weeks).hasSize(8);
        var theirs = weeks.get(5);
        assertThat(theirs.path("joined").asInt()).isOne();
        assertThat(theirs.path("back").valueStream().map(JsonNode::asInt)).containsExactly(1, 0, 1);
        assertThat(admin("/traffic/hours")).hasSizeBetween(1, 2);
        var page = admin("/traffic/pages" + window(TODAY.minusDays(20), TODAY)).get(0);
        assertThat(page.path("visits").asInt()).isEqualTo(2);
        assertThat(page.path("seconds").asInt()).isEqualTo(120);
        var funnel = admin("/traffic/funnel" + window(TODAY.minusDays(15), TODAY.minusDays(13)));
        assertThat(funnel.path("joined").asInt()).isOne();
        assertThat(funnel.path("learned").asInt()).isZero();
        assertThat(funnel.path("paid").asInt()).isZero();
    }

    @Test
    void peopleAreFoundByNameAddressPlanAndLastVisit() {
        var ann = me("ann");
        var bob = me("bob");
        visited(ann, TODAY);
        when(auth.findByEmail("bob@")).thenReturn(List.of(address("bob")));
        when(auth.addresses(any()))
                .thenAnswer(call ->
                        call.<Collection<String>>getArgument(0).stream()
                                .map(MonitorTest::address)
                                .toList());
        assertThat(ids("?q=ANN")).containsExactly(ann.toString());
        assertThat(ids("?q=bob@")).containsExactly(bob.toString());
        assertThat(ids("?q=%25")).isEmpty();
        assertThat(ids("?active=1")).containsExactly(ann.toString());
        assertThat(ids("?away=1&role=USER"))
                .contains(bob.toString())
                .doesNotContain(ann.toString());
        assertThat(ids("?plan=PAID")).isEmpty();
        assertThat(ids("?plan=FREE&role=ADMIN")).containsExactly(admin.toString());
        assertThat(ids("?status=SUSPENDED")).isEmpty();
        assertThat(api.send("GET", "/admin/people?status=X", "admin", null).status())
                .isEqualTo(400);

        when(auth.devices("ann"))
                .thenReturn(
                        List.of(
                                new BetterAuthAdapter.Device(
                                        "Firefox · Linux", Instant.now(), Instant.now())));
        var person = admin("/people/" + ann);
        assertThat(person.at("/person/email").asString()).isEqualTo("ann@example.test");
        assertThat(person.at("/devices/0/name").asString()).isEqualTo("Firefox · Linux");
        assertThat(person.path("days")).hasSize(1);
        // Without the auth service the page still opens.
        doThrow(new IllegalStateException()).when(auth).addresses(any());
        when(auth.devices("ann")).thenThrow(new IllegalStateException());
        assertThat(admin("/people/" + ann).at("/person/email").isNull()).isTrue();
        assertThat(api.send("GET", "/admin/people/" + UUID.randomUUID(), "admin", null).status())
                .isEqualTo(404);
    }

    static BetterAuthAdapter.Address address(String subject) {
        return new BetterAuthAdapter.Address(subject, subject + "@example.test", true);
    }

    List<String> ids(String query) {
        return admin("/people" + query)
                .valueStream()
                .map(row -> row.path("id").asString())
                .toList();
    }

    @Test
    void aiCostsCarryNamesAndSayWhenTheyAreUnknown() {
        when(ai.usage(any(), any(), isNull()))
                .thenReturn(
                        List.of(
                                new Usage(
                                        TODAY,
                                        "shadowing",
                                        "azure-speech",
                                        "stt",
                                        "SECOND",
                                        2,
                                        1,
                                        new BigDecimal("0.5"),
                                        7200,
                                        0)));
        when(ai.topUsers(any(), any(), anyInt()))
                .thenReturn(List.of(new UserCost(admin, 2, BigDecimal.ONE)));
        var usage = admin("/ai/usage" + window(TODAY, TODAY));
        assertThat(usage.at("/0/usd").asDouble()).isEqualTo(0.5);
        assertThat(admin("/ai/users" + window(TODAY, TODAY)).at("/0/name").asString())
                .isEqualTo("admin");
        var free = admin("/ai/free-tier");
        assertThat(free.path("speechSeconds").asLong()).isEqualTo(7200);
        assertThat(free.path("speechSecondsFree").asLong()).isEqualTo(7200);
        assertThat(free.path("speechPaidUsd").asDouble(-1)).isZero();
        assertThat(free.path("speechPaidCapUsd").asDouble()).isEqualTo(25);
        when(ai.usage(any(), any(), any())).thenThrow(new AiUnavailableException("HTTP_502"));
        assertThat(api.send("GET", "/admin/ai/usage" + window(TODAY, TODAY), "admin", null).error())
                .isEqualTo("AI_COSTS_UNAVAILABLE");
        var unknown = admin("/ai/free-tier");
        assertThat(unknown.path("speechSeconds").isNull()).isTrue();
        assertThat(unknown.path("speechPaidUsd").isNull()).isTrue();
    }

    private void spent(String usd) {
        when(ai.configured()).thenReturn(true);
        when(ai.costs(any(), any())).thenReturn(List.of(new Cost("x", new BigDecimal(usd))));
    }

    /** Subjects of what is open now, of that kind. */
    private List<String> open(String kind) {
        return jdbc.queryForList(
                "SELECT subject FROM monitor.alert WHERE kind = ? AND closed_at IS NULL",
                String.class,
                kind);
    }

    @Test
    void anAlertIsToldOnceClosesAndOpensAgain() {
        // The first budget is 10 USD.
        spent("4.99");
        watch.watch();
        assertThat(open("AI_MONEY")).isEmpty();
        spent("5");
        watch.watch();
        watch.watch();
        verify(discord, times(1)).send(contains("50%"), anyString());
        spent("11");
        watch.watch();
        assertThat(open("AI_MONEY")).hasSize(1).first().asString().endsWith("100%");
        verify(discord, never()).send(contains("80%"), anyString());
        // Nobody can tell: it stays open.
        when(ai.costs(any(), any())).thenThrow(new AiUnavailableException("HTTP_502"));
        watch.watch();
        assertThat(open("AI_MONEY")).hasSize(1);

        when(jobs.counts()).thenReturn(new JobBoard.Counts(0, 0, 2, 0));
        watch.watch();
        when(jobs.counts()).thenReturn(new JobBoard.Counts(0, 0, 0, 0));
        watch.watch();
        assertThat(open("JOBS")).isEmpty();
        when(jobs.counts()).thenReturn(new JobBoard.Counts(0, 0, 1, 0));
        watch.watch();
        verify(discord, times(2)).send(contains("chạy nền"), anyString());
        assertThat(admin("/alerts").get(0).path("closedAt").isNull()).isTrue();
    }

    private void spoken(String usd) {
        when(ai.configured()).thenReturn(true);
        when(ai.usage(any(), any(), isNull()))
                .thenReturn(
                        List.of(
                                new Usage(
                                        TODAY,
                                        "speaking-listen",
                                        "azure-speech-s0",
                                        "stt",
                                        "SECOND",
                                        1,
                                        0,
                                        new BigDecimal(usd),
                                        60,
                                        0)));
    }

    private void paidLimit(String setting, int usd) {
        jdbc.update("UPDATE control.setting SET amount = ? WHERE code = ?", usd, setting);
    }

    @Test
    void eachLimitOfThePaidSpeechKeyIsToldOnce() {
        String month = TODAY.toString().substring(0, 7);
        paidLimit("SPEECH_PAID_USD", 10);
        try {
            spoken("6.99");
            watch.watch();
            assertThat(open("SPEECH_MONEY")).isEmpty();
            spoken("7");
            watch.watch();
            watch.watch();
            assertThat(open("SPEECH_MONEY")).containsExactly(month + " 7 USD");
            // An unclear call was cheaper than feared, and then the money went on.
            spoken("6.9");
            watch.watch();
            assertThat(open("SPEECH_MONEY")).isEmpty();
            spoken("7.1");
            watch.watch();
            verify(discord, times(1)).send(contains("7 USD"), eq("/admin/money"));
            spoken("10.2");
            watch.watch();
            watch.watch();
            verify(discord, times(1)).send(contains("10 USD (10.20 / 10.00 USD)"), anyString());
            assertThat(admin("/ai/free-tier").path("speechPaidUsd").asDouble()).isEqualTo(10.2);

            paidLimit("SPEECH_PAID_USD", 25);
            spoken("15");
            watch.watch();
            watch.watch();
            verify(discord, times(1)).send(contains("15 USD (15.00 / 25.00 USD)"), anyString());

            paidLimit("SPEECH_PAID_USD", 12);
            spoken("12");
            watch.watch();
            verify(discord, times(1)).send(contains("12 USD (12.00"), anyString());
            // Switched off, there is nothing to reach.
            paidLimit("SPEECH_PAID_USD", 0);
            watch.watch();
            assertThat(open("SPEECH_MONEY")).isEmpty();
        } finally {
            paidLimit("SPEECH_PAID_USD", 25);
        }
    }

    @Test
    void errorsSlowRoutesAndRefusedSignInsAreNoticed() {
        for (int i = 0; i < 10; i++) call(500, 20, null);
        for (int i = 0; i < 20; i++) call(200, 5000, null);
        when(auth.refusedSignIns(10)).thenReturn(30);
        watch.watch();
        assertThat(open("ERRORS")).hasSize(1);
        assertThat(open("SLOW_ROUTE")).containsExactly("GET /api/v1/tests");
        assertThat(open("SIGN_INS")).hasSize(1);
    }

    @Test
    void aServiceIsDownAfterThreeMissedAnswers() {
        when(health.check()).thenReturn(List.of(new Check("AI", State.DOWN, 0)));
        watch.watch();
        watch.watch();
        assertThat(open("SERVICE")).isEmpty();
        watch.watch();
        assertThat(open("SERVICE")).containsExactly("AI");
        assertThat(admin("/system").at("/services/0/state").asString()).isEqualTo("DOWN");
        when(health.check()).thenReturn(List.of(new Check("AI", State.UP, 4)));
        watch.watch();
        assertThat(open("SERVICE")).isEmpty();
    }

    @Test
    void whatDiscordRefusedIsSentLater() {
        when(discord.send(anyString(), anyString())).thenReturn(false);
        alerts.payment(42);
        alerts.tell();
        assertThat(admin("/alerts").get(0).path("told").asBoolean()).isFalse();
        reset(discord);
        when(discord.configured()).thenReturn(true);
        when(discord.send(contains("42"), anyString())).thenReturn(true);
        alerts.tell();
        alerts.tell();
        verify(discord, times(1)).send(anyString(), anyString());
        assertThat(admin("/alerts").get(0).path("told").asBoolean()).isTrue();
    }

    @Test
    void failedWorkIsTriedAgainAndNoted() {
        var job = UUID.randomUUID();
        when(jobs.retry(job)).thenReturn(true);
        var path = "/admin/system/jobs/" + job;
        assertThat(api.send("POST", path + "/retry", "learner", null).status()).isEqualTo(403);
        assertThat(api.send("POST", path + "/retry", "admin", null).status()).isEqualTo(200);
        assertThat(api.send("DELETE", path, "admin", null).status()).isEqualTo(404);
        verify(jobs).dismiss(eq(job));
        assertThat(admin("/history?targetId=" + job).at("/0/action").asString())
                .isEqualTo("JOB_RETRIED");
        assertThat(admin("/system").path("databaseBytes").asLong()).isPositive();
    }
}
