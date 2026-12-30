package com.bandup.modules.practice.speaking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.bandup.SocketClient;
import com.bandup.modules.practice.api.PracticeApi;
import com.bandup.modules.practice.api.dto.SpeakingTurn;
import com.bandup.modules.practice.speaking.job.SpeakingUpkeepJob;
import com.bandup.modules.practice.speaking.service.SpeakingQueueService;
import com.bandup.modules.practice.speaking.service.SpeakingRoomService;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;

import tools.jackson.databind.JsonNode;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import java.util.stream.IntStream;

/**
 * Who gets into the speaking room, with a real Postgres. Only the free key is left, so there is one
 * place. Time passes by asking the queue to move on at a later moment.
 */
class SpeakingQueueTest extends SpeakingTestBase {
    @Autowired SpeakingRoomService rooms;
    @Autowired SpeakingQueueService queue;
    @Autowired SpeakingUpkeepJob upkeep;
    @Autowired PracticeApi practice;
    private final List<SocketClient> sockets = new ArrayList<>();
    private String test;

    @BeforeEach
    void onePlace() {
        jdbc.update("DELETE FROM billing.bonus_use");
        limit("SPEECH_PAID_USD", 0);
        test = published(vstepSpeaking());
    }

    @AfterEach
    void closeSockets() {
        sockets.forEach(SocketClient::close);
    }

    /** A session of a learner with this plan, not in the queue yet. */
    private String session(String user, String plan) {
        if (!user.equals("learner")) subscribe(user, plan);
        var reply = begin(user, test, "EXAM", null);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(201);
        return id(reply.data());
    }

    private JsonNode join(String user, String session) {
        var reply = queue(user, session, false);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(200);
        return reply.data();
    }

    private String joined(String user, String plan) {
        String session = session(user, plan);
        join(user, session);
        return session;
    }

    private JsonNode turn(String user) {
        return api.send("GET", "/speaking/queue", user, null).data();
    }

    /** Such as "WAITING 2", or "OUT". */
    private String place(String user) {
        var turn = turn(user);
        if (turn.isEmpty()) return "OUT";
        return turn.path("state").asString() + " " + turn.path("place").asInt();
    }

    private void later(int seconds) {
        rooms.moveQueue(Instant.now().plusSeconds(seconds));
    }

    /** As if somebody had come this much earlier. */
    private void cameEarlier(String session, int minutes) {
        jdbc.update(
                "UPDATE practice.speaking_queue SET joined_at = joined_at - make_interval(mins => ?),"
                        + " rank_at = rank_at - make_interval(mins => ?) WHERE session_id = ?::uuid",
                minutes,
                minutes,
                session);
    }

    /** The learner is inside the room. */
    private String inside() {
        String session = session("learner", null);
        entered(session);
        return session;
    }

    private String ended(String session) {
        return jdbc.queryForObject(
                "SELECT status || ' ' || coalesce(end_reason, '') FROM practice.speaking_session"
                        + " WHERE id = ?::uuid",
                String.class,
                session);
    }

    private String hold(String session) {
        return jdbc.queryForObject(
                "SELECT status FROM billing.feature_hold WHERE request_id = ?::uuid",
                String.class,
                session);
    }

    private List<String> passes() {
        return jdbc.queryForList(
                "SELECT status FROM billing.feature_hold WHERE feature_code = 'SPEAKING_FAST_PASS'"
                        + " ORDER BY created_at",
                String.class);
    }

    private int passesUsed() {
        return jdbc.queryForObject(
                "SELECT coalesce(sum(used_count), 0)::int FROM billing.feature_usage"
                        + " WHERE feature_code = 'SPEAKING_FAST_PASS'",
                Integer.class);
    }

    // Getting a place

    @Test
    void aFreePlaceIsGivenAtOnce() {
        String session = session("learner", null);
        assertThat(turn("learner").isEmpty()).isTrue();
        assertThat(of("learner", "POST", session, "/ticket").error()).isEqualTo("NOT_YOUR_TURN");
        var turn = join("learner", session);
        assertThat(turn.path("state").asString()).isEqualTo("CALLED");
        assertThat(turn.path("minutes").asInt()).isZero();
        assertThat(turn.path("headStartMinutes").asInt()).isEqualTo(8);
        assertThat(Instant.parse(turn.path("calledUntil").asString()))
                .isBetween(Instant.now().plusSeconds(50), Instant.now().plusSeconds(61));
        entered(session);
        assertThat(place("learner")).isEqualTo("OUT");
        assertThat(queue("learner", session, false).error()).isEqualTo("SPEAKING_RUNNING");
    }

    @Test
    void theNextOneIsCalledWhenTheRoomEnds() {
        String first = inside();
        String second = joined("binh", "PRO");
        assertThat(place("binh")).isEqualTo("WAITING 1");
        assertThat(turn("binh").path("minutes").asInt()).isEqualTo(10);
        assertThat(of("binh", "POST", second, "/ticket").error()).isEqualTo("NOT_YOUR_TURN");
        assertThat(join("binh", second).path("place").asInt()).as("again changes nothing").isOne();
        end(first, "COMPLETED");
        assertThat(place("binh")).isEqualTo("CALLED 0");
        assertThat(of("binh", "POST", second, "/ticket").status()).isEqualTo(200);
    }

    @Test
    void ofTenAtOnceOneGetsTheLastPlace() throws Exception {
        var users = IntStream.range(0, 10).mapToObj(i -> "user" + i).toList();
        var calls = new ArrayList<Callable<String>>();
        var together = new CyclicBarrier(users.size());
        for (String user : users) {
            String session = session(user, "PRO");
            calls.add(() -> {
                together.await();
                return join(user, session).path("state").asString();
            });
        }
        try (var pool = Executors.newFixedThreadPool(users.size())) {
            var states = new ArrayList<String>();
            for (var one : pool.invokeAll(calls)) states.add(one.get());
            assertThat(states).containsOnlyOnce("CALLED");
        }
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM practice.speaking_queue WHERE called_until IS NOT NULL",
                                Integer.class))
                .isOne();
    }

    @Test
    void aBetterPlanGoesPastButNotPastTheHead() {
        inside();
        String head = joined("an", "PRO_LITE");
        String lite = joined("binh", "PRO_LITE");
        cameEarlier(head, 1);
        cameEarlier(lite, 7);
        joined("chi", "PRO_MAX");
        assertThat(place("an")).as("locked, though binh ranks first").isEqualTo("WAITING 1");
        assertThat(place("chi")).as("8 minutes more than binh").isEqualTo("WAITING 2");
        assertThat(place("binh")).isEqualTo("WAITING 3");
        joined("dung", "PRO");
        assertThat(place("dung")).as("4 minutes more than binh").isEqualTo("WAITING 4");
    }

    @Test
    void aPlanBoughtWhileWaitingCountsAtOnce() {
        inside();
        joined("an", "PRO");
        String binh = joined("binh", "PRO");
        cameEarlier(binh, 1);
        joined("chi", "PRO_LITE");
        assertThat(place("chi")).isEqualTo("WAITING 3");
        jdbc.update(
                "UPDATE billing.subscription SET plan_id = (SELECT id FROM billing.plan WHERE code = 'PRO_MAX')"
                        + " WHERE user_id = ?::uuid",
                userId("chi"));
        later(0);
        assertThat(place("chi")).isEqualTo("WAITING 2");
        assertThat(turn("chi").path("headStartMinutes").asInt()).isEqualTo(12);
        jdbc.update("DELETE FROM billing.subscription WHERE user_id = ?::uuid", userId("chi"));
        later(0);
        assertThat(turn("chi").path("headStartMinutes").asInt()).isEqualTo(12);
    }

    // The part of the money that is kept for those who pay

    /** Five places, but the free plan may only use the free key. */
    private void freeKeyForTrials() {
        limit("SPEECH_PAID_USD", 25);
        limit("SPEECH_PAID_FREE_USD", 0);
    }

    private String trial(String user) {
        jdbc.update(
                "INSERT INTO billing.free_ai_claim (user_id, google_hash, created_at) VALUES (?::uuid, ?, now())",
                userId(user),
                user);
        var part = parts(test, "SPEAKING").subList(0, 1);
        var reply = begin(user, test, "EXAM", part);
        assertThat(reply.status()).as(reply.body().toString()).isEqualTo(201);
        String session = id(reply.data());
        join(user, session);
        return session;
    }

    /** Enters, and says which keys the room may use. */
    private String accounts(String user) {
        String session = turn(user).path("sessionId").asString();
        String ticket = of(user, "POST", session, "/ticket").data().path("ticket").asString();
        return exchange(ticket).data().path("accounts").toString();
    }

    @Test
    void aTrialWaitsForAnEmptyRoomWithoutHoldingUpThosePaying() {
        freeKeyForTrials();
        String first = inside();
        trial("an");
        assertThat(place("an")).isEqualTo("WAITING 1");
        joined("binh", "PRO");
        assertThat(place("binh")).isEqualTo("CALLED 0");
        String chi = joined("chi", "PRO");
        assertThat(accounts("chi")).as("the first room has the free key").isEqualTo("[\"PAID\"]");

        end(first, "COMPLETED");
        end(chi, "COMPLETED");
        assertThat(place("an")).as("binh is about to enter").isEqualTo("WAITING 1");
        of("binh", "POST", turn("binh").path("sessionId").asString(), "/cancel");
        assertThat(place("an")).isEqualTo("CALLED 0");
        assertThat(accounts("an")).isEqualTo("[\"FREE\"]");
    }

    @Test
    void withoutTheFreeKeyTrialsStopAndThosePayingGoOn() {
        freeKeyForTrials();
        inside();
        String waiting = trial("an");
        limit("SPEECH_HOURS", 0);
        later(1);
        assertThat(place("an")).isEqualTo("OUT");
        assertThat(hold(waiting)).isEqualTo("RELEASED");
        assertThat(begin("an", test, "EXAM", parts(test, "SPEAKING").subList(0, 1)).error())
                .isEqualTo("SPEAKING_UNAVAILABLE");
        joined("binh", "PRO");
        assertThat(place("binh")).isEqualTo("CALLED 0");
    }

    // Calls nobody answers

    @Test
    void aMissedCallCostsOnePlaceAndTheSecondTheTurn() {
        String first = joined("learner", null);
        joined("an", "PRO");
        joined("binh", "PRO");
        later(61);
        assertThat(place("an")).isEqualTo("CALLED 0");
        assertThat(place("learner")).isEqualTo("WAITING 1");
        assertThat(turn("learner").path("missed").asInt()).isOne();
        assertThat(place("binh")).isEqualTo("WAITING 2");
        assertThat(ended(first)).isEqualTo("CREATED ");

        later(122);
        assertThat(place("learner")).isEqualTo("CALLED 0");
        later(183);
        assertThat(place("learner")).isEqualTo("OUT");
        assertThat(ended(first)).isEqualTo("FAILED EXPIRED");
        assertThat(hold(first)).isEqualTo("RELEASED");
    }

    @Test
    void aloneTheyAreCalledAgainAtOnce() {
        joined("learner", null);
        later(61);
        assertThat(place("learner")).isEqualTo("CALLED 0");
        assertThat(turn("learner").path("missed").asInt()).isOne();
    }

    @Test
    void aTicketKeepsThePlaceUntilItEnds() {
        String session = joined("learner", null);
        jdbc.update(
                "UPDATE practice.speaking_queue SET called_until = now() + interval '5 seconds'");
        assertThat(of("learner", "POST", session, "/ticket").status()).isEqualTo(200);
        later(20);
        assertThat(turn("learner").path("missed").asInt()).isZero();
        later(35);
        assertThat(turn("learner").path("missed").asInt()).isOne();
    }

    // Leaving

    @Test
    void leavingGivesTheUseBackAndThePlaceToTheNext() {
        String first = joined("learner", null);
        joined("an", "PRO");
        assertThat(of("learner", "POST", first, "/cancel").status()).isEqualTo(204);
        assertThat(hold(first)).isEqualTo("RELEASED");
        assertThat(place("learner")).isEqualTo("OUT");
        assertThat(place("an")).isEqualTo("CALLED 0");
    }

    @Test
    void startingAnotherSessionLeavesTheQueueWithTheFirst() {
        inside();
        String old = joined("an", "PRO");
        var other = begin("an", test, "PRACTICE", null);
        assertThat(other.status()).isEqualTo(201);
        assertThat(place("an")).isEqualTo("OUT");
        assertThat(ended(old)).isEqualTo("FAILED EXPIRED");
    }

    @Test
    void whoWaitsLongIsNotForgotten() {
        inside();
        String waiting = joined("an", "PRO");
        jdbc.update(
                "UPDATE practice.speaking_session SET created_at = now() - interval '2 hours'"
                        + " WHERE id = ?::uuid",
                waiting);
        upkeep.run();
        assertThat(place("an")).isEqualTo("WAITING 1");
        assertThat(ended(waiting)).isEqualTo("CREATED ");
    }

    // The connection

    private SocketClient listens(String user, String session) {
        var socket = SocketClient.open(internalPort, "http://localhost:3000", user);
        sockets.add(socket);
        return socket.join("speaking-queue:" + session);
    }

    private boolean absent(String session) {
        return jdbc.queryForObject(
                "SELECT absent_since IS NOT NULL FROM practice.speaking_queue"
                        + " WHERE session_id = ?::uuid",
                Boolean.class,
                session);
    }

    @Test
    void whoIsGoneForThreeMinutesLosesTheTurn() {
        inside();
        String gone = joined("an", "PRO");
        String here = joined("binh", "PRO");
        listens("binh", here).await("joined");
        await().atMost(Duration.ofSeconds(8)).until(() -> !absent(here));
        assertThat(absent(gone)).isTrue();
        later(120);
        assertThat(place("an")).isEqualTo("WAITING 1");
        later(185);
        assertThat(place("an")).isEqualTo("OUT");
        assertThat(hold(gone)).isEqualTo("RELEASED");
        assertThat(place("binh")).isEqualTo("WAITING 1");
    }

    @Test
    void whoComesBackInTimeKeepsTheTurn() {
        inside();
        String session = joined("an", "PRO");
        later(120);
        listens("an", session).await("joined");
        await().atMost(Duration.ofSeconds(8)).until(() -> !absent(session));
        later(185);
        assertThat(place("an")).isEqualTo("WAITING 1");
        queue.forgetPresence(Instant.now());
        assertThat(absent(session)).as("nobody is connected after a restart").isTrue();
    }

    @Test
    void theTurnIsToldToItsOwnerAndNobodyElse() {
        String first = inside();
        String session = joined("an", "PRO");
        var mine = listens("an", session);
        mine.await("joined");
        var nosy = listens("binh", session);
        assertThat(nosy.await("refused").path("topic").asString()).contains(session);
        end(first, "COMPLETED");
        var called =
                mine.await(
                        "speaking-queue",
                        frame -> frame.at("/data/state").asString().equals("CALLED"));
        assertThat(called.at("/data/sessionId").asString()).isEqualTo(session);
        of("an", "POST", session, "/cancel");
        var out =
                mine.await(
                        "speaking-queue",
                        frame -> frame.at("/data/state").asString().equals("OUT"));
        assertThat(out.path("reason").asString()).isEqualTo("LEFT");
        assertThat(nosy.frames("speaking-queue")).isEmpty();
        assertThat(turn("binh").isEmpty()).isTrue();
        assertThat(queue("binh", session, false).status()).isEqualTo(404);
        assertThat(queue(null, session, false).status()).isEqualTo(401);
        assertThat(api.send("GET", "/speaking/queue", null, null).status()).isEqualTo(401);
    }

    // A room that is busy after all

    private void rested() {
        jdbc.update("UPDATE practice.speaking_queue SET rests_until = now()");
        later(0);
    }

    @Test
    void aBusyRoomPutsTheLearnerBackToTheHead() {
        String session = inside();
        String other = joined("an", "PRO_MAX");
        cameEarlier(other, 60);
        end(session, "BUSY");
        end(session, "BUSY");
        assertThat(ended(session)).isEqualTo("CREATED ");
        assertThat(hold(session)).isEqualTo("HELD");
        assertThat(place("learner")).isEqualTo("WAITING 1");
        assertThat(place("an")).isEqualTo("WAITING 2");
        rested();
        assertThat(place("learner")).isEqualTo("CALLED 0");
        entered(session);
        said(session, 2, "I think so");
        end(session, "COMPLETED");
        assertThat(hold(session)).isEqualTo("COMMITTED");
    }

    @Test
    void theThirdTimeEndsTheSession() {
        String session = inside();
        for (int again = 0; again < 2; again++) {
            end(session, "BUSY");
            rested();
            entered(session);
        }
        end(session, "BUSY");
        assertThat(ended(session)).isEqualTo("FAILED BUSY");
        assertThat(hold(session)).isEqualTo("RELEASED");
        assertThat(place("learner")).isEqualTo("OUT");
    }

    // Fast passes

    private String waitingWithPass() {
        joined("an", "PRO");
        String binh = joined("binh", "PRO");
        cameEarlier(binh, 1);
        String session = session("chi", "PRO");
        assertThat(queue("chi", session, true).status()).isEqualTo(200);
        return session;
    }

    @Test
    void aPassGoesPastAndIsUsedUpInTheRoom() {
        String first = inside();
        String session = waitingWithPass();
        assertThat(place("chi")).isEqualTo("WAITING 2");
        var turn = turn("chi");
        assertThat(turn.path("passUsed").asBoolean()).isTrue();
        assertThat(turn.path("passesLeft").asInt()).isOne();
        assertThat(turn.path("headStartMinutes").asInt()).isEqualTo(16);
        queue("chi", session, true);
        assertThat(passes()).as("one is enough").containsExactly("HELD");

        end(first, "COMPLETED");
        api.send("POST", SESSIONS + "/" + turnOf("an") + "/cancel", "an", null);
        assertThat(place("chi")).isEqualTo("CALLED 0");
        var ticket = of("chi", "POST", session, "/ticket").data().path("ticket").asString();
        assertThat(exchange(ticket).status()).isEqualTo(200);
        assertThat(passes()).as("the room may still be busy").containsExactly("HELD");
        room("/sessions/" + session + "/check", Map.of());
        assertThat(passes()).containsExactly("COMMITTED");
        end(session, "FAILED");
        assertThat(passes()).containsExactly("COMMITTED");
        assertThat(passesUsed()).isOne();
    }

    private String turnOf(String user) {
        return turn(user).path("sessionId").asString();
    }

    @ParameterizedTest
    @ValueSource(strings = {"LEAVES", "ABSENT", "CLOSED"})
    void aPassComesBackWithoutTheRoom(String how) {
        inside();
        String session = waitingWithPass();
        switch (how) {
            case "LEAVES" -> of("chi", "POST", session, "/cancel");
            case "ABSENT" -> later(200);
            default -> {
                noSpeechLeft();
                later(0);
            }
        }
        assertThat(place("chi")).isEqualTo("OUT");
        assertThat(passes()).containsExactly("RELEASED");
        assertThat(passesUsed()).isZero();
        assertThat(hold(session)).isEqualTo("RELEASED");
    }

    @Test
    void aPassIsNotTakenWhenItChangesNothing() {
        String session = session("learner", null);
        assertThat(queue("learner", session, true).data().path("state").asString())
                .isEqualTo("CALLED");
        String head = session("an", "PRO");
        assertThat(queue("an", head, true).data().path("passUsed").asBoolean()).isFalse();
        assertThat(passes()).isEmpty();
    }

    @Test
    void withoutAPassTheTurnStays() {
        inside();
        joined("an", "PRO");
        String session = joined("binh", "PRO_LITE");
        queue("binh", session, true);
        of("binh", "POST", session, "/cancel");
        jdbc.update(
                "UPDATE billing.plan_feature SET quota = 0 WHERE feature_code = 'SPEAKING_FAST_PASS'"
                        + " AND plan_id = (SELECT id FROM billing.plan WHERE code = 'PRO_LITE')");
        try {
            String again = id(begin("binh", test, "EXAM", null).data());
            join("binh", again);
            assertThat(queue("binh", again, true).error()).isEqualTo("QUOTA_EXCEEDED");
            assertThat(place("binh")).isEqualTo("WAITING 2");
        } finally {
            jdbc.update(
                    "UPDATE billing.plan_feature SET quota = 1 WHERE feature_code = 'SPEAKING_FAST_PASS'"
                            + " AND plan_id = (SELECT id FROM billing.plan WHERE code = 'PRO_LITE')");
        }
    }

    // The budget

    @Test
    void withThePaidKeyThereAreFivePlacesAndWithoutItOne() {
        limit("SPEECH_PAID_USD", 10);
        var sessions = new ArrayList<String>();
        for (int i = 0; i < 6; i++) sessions.add(joined("user" + i, "PRO"));
        assertThat(place("user4")).isEqualTo("CALLED 0");
        assertThat(place("user5")).isEqualTo("WAITING 1");
        limit("SPEECH_PAID_USD", 0);
        of("user0", "POST", sessions.getFirst(), "/cancel");
        assertThat(place("user5")).as("four are still called").isEqualTo("WAITING 1");
        for (int i = 1; i < 5; i++) of("user" + i, "POST", sessions.get(i), "/cancel");
        assertThat(place("user5")).isEqualTo("CALLED 0");
    }

    @ParameterizedTest
    @ValueSource(strings = {"BUDGET", "SWITCH"})
    void everybodyIsToldWhenTheRoomCloses(String why) {
        String inside = inside();
        String session = joined("an", "PRO");
        String other = joined("binh", "PRO");
        var socket = listens("an", session);
        socket.await("joined");
        if (why.equals("BUDGET")) noSpeechLeft();
        else level("SPEAKING_ROOM", "OFF");
        later(0);
        for (String one : List.of(session, other)) {
            assertThat(ended(one)).isEqualTo("FAILED EXPIRED");
            assertThat(hold(one)).isEqualTo("RELEASED");
        }
        assertThat(
                        socket.await(
                                        "speaking-queue",
                                        frame -> frame.at("/data/state").asString().equals("OUT"))
                                .path("reason")
                                .asString())
                .isEqualTo("CLOSED");
        assertThat(ended(inside)).isEqualTo("LIVE ");
    }

    // What others may know

    @Test
    void othersCanSeeWhoWaitsIsCalledAndJustCameOut() {
        String first = inside();
        String second = joined("binh", "PRO");
        joined("chi", "PRO");
        assertThat(seen("learner")).as("inside").isNull();
        assertThat(seen("binh")).isEqualTo(new SpeakingTurn("WAITING", 1));
        assertThat(seen("chi")).isEqualTo(new SpeakingTurn("WAITING", 2));
        assertThat(seen("dung")).isNull();
        end(first, "COMPLETED");
        assertThat(seen("learner")).isEqualTo(new SpeakingTurn("DONE", 0));
        assertThat(seen("binh")).isEqualTo(new SpeakingTurn("CALLED", 0));
        assertThat(seen("chi")).isEqualTo(new SpeakingTurn("WAITING", 1));
        jdbc.update(
                "UPDATE practice.speaking_session SET ended_at = now() - interval '11 minutes'"
                        + " WHERE id = ?::uuid",
                first);
        assertThat(seen("learner")).as("long ago").isNull();
        assertThat(of("binh", "POST", second, "/cancel").status()).isLessThan(300);
        assertThat(seen("binh")).as("never spoke").isNull();
    }

    private SpeakingTurn seen(String user) {
        var id = UUID.fromString(userId(user));
        return practice.speakingTurns(List.of(id)).get(id);
    }
}
