package com.bandup.modules.room;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.SocketClient;
import com.bandup.infrastructure.realtime.RealtimeHub;
import com.bandup.modules.identity.event.AccountLockedEvent;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.transaction.support.TransactionTemplate;

import tools.jackson.databind.JsonNode;

import java.util.List;
import java.util.UUID;
import java.util.function.Predicate;
import java.util.stream.IntStream;

/** Who may listen, who counts as present, and how fast somebody is cut off. */
class RoomSocketTest extends RoomTestBase {
    @Autowired ApplicationEventPublisher events;
    @Autowired TransactionTemplate transaction;
    @Autowired RealtimeHub hub;

    private static Predicate<JsonNode> part(String part) {
        return frame -> frame.path("part").asString().equals(part);
    }

    /** "name present activity" of everybody, as this member sees it. */
    private List<String> people(String user, String roomId) {
        return ok(get(user, "/rooms/" + roomId + "/people"))
                .valueStream()
                .map(p ->
                        p.path("displayName").asString()
                                + (p.path("present").asBoolean() ? " here" : " away")
                                + (p.path("activity").isNull()
                                        ? ""
                                        : " " + p.path("activity").asString()))
                .toList();
    }

    @Test
    void onlyOurOwnPagesWithASessionConnect() {
        assertThat(SocketClient.refused(port, "https://evil.example", "an")).isEqualTo(403);
        assertThat(SocketClient.refused(port, null, "an")).isEqualTo(403);
        assertThat(SocketClient.refused(port, ORIGIN, null)).isEqualTo(401);
        ENDED.add("an");
        assertThat(SocketClient.refused(port, ORIGIN, "an")).isEqualTo(401);
    }

    @Test
    void aBackendThatStopsSendsEverybodyToTheNextOne() {
        var an = connect("an");
        ReflectionTestUtils.invokeMethod(hub, "sendAway");
        // The page connects again by itself after this code.
        assertThat(an.awaitClose()).isEqualTo(1012);
    }

    @Test
    void outsidersCannotListen() {
        String id = open("an", "PRIVATE", 4);
        var binh = connect("binh");
        for (String topic : List.of("room:" + id, "room:" + UUID.randomUUID())) {
            binh.join(topic);
            binh.await("refused", f -> f.path("topic").asString().equals(topic));
        }
        binh.join("room:nonsense").join("other:" + id).join("");
        binh.send("{\"type\":\"typing\",\"topic\":\"room:" + id + "\"}");
        var an = visit("an", id);
        SocketClient.pause(200);
        assertThat(an.frames("typing")).isEmpty();
        assertThat(binh.frames("joined")).isEmpty();
        assertThat(binh.isOpen()).isTrue();
    }

    @Test
    void membersSeeEachOtherComeAndGo() {
        String id = together("an", "binh");
        var an = visit("an", id);
        assertThat(people("an", id)).containsExactly("an here", "binh away");
        an.forget();
        var binh = visit("binh", id);
        an.await("changed", part("PEOPLE"));
        binh.send("{\"type\":\"activity\",\"topic\":\"room:" + id + "\",\"activity\":\"WRITING\"}");
        eventually(
                () -> assertThat(people("an", id)).containsExactly("an here", "binh here WRITING"));
        binh.send("{\"type\":\"activity\",\"topic\":\"room:" + id + "\",\"activity\":null}");
        eventually(() -> assertThat(people("an", id)).containsExactly("an here", "binh here"));

        // Leaving the page on purpose shows at once.
        binh.send("{\"type\":\"leave\",\"topic\":\"room:" + id + "\"}");
        eventually(() -> assertThat(people("an", id)).containsExactly("an here", "binh away"));
    }

    @Test
    void twoTabsAreOnePersonAndALostNetworkIsNotLeaving() {
        String id = together("an", "binh");
        var an = visit("an", id);
        var first = visit("binh", id);
        var second = visit("binh.tab", id);
        eventually(() -> assertThat(people("an", id)).containsExactly("an here", "binh here"));
        an.forget();
        first.drop();
        SocketClient.pause(GRACE.toMillis() + 1500);
        assertThat(people("an", id)).containsExactly("an here", "binh here");
        assertThat(an.frames("changed")).as("nobody left").isEmpty();

        second.drop();
        SocketClient.pause(300);
        assertThat(people("an", id)).as("grace").containsExactly("an here", "binh here");
        visit("binh", id);
        SocketClient.pause(GRACE.toMillis() + 1500);
        assertThat(people("an", id)).as("came back").containsExactly("an here", "binh here");
        assertThat(an.frames("changed")).isEmpty();
    }

    @Test
    void whoStaysAwayIsGoneAfterTheGrace() {
        String id = together("an", "binh");
        visit("an", id);
        visit("binh", id).drop();
        eventually(() -> assertThat(people("an", id)).containsExactly("an here", "binh away"));
    }

    @Test
    void beingShownTheDoorCutsTheSocketAtOnce() {
        String id = together("an", "binh");
        var binh = visit("binh", id);
        var tab = visit("binh.tab", id);
        ok(delete("an", "/rooms/" + id + "/people/" + userId("binh") + "?ban=true"));
        assertThat(binh.await("removed").path("reason").asString()).isEqualTo("BANNED");
        tab.await("removed");
        assertThat(people("an", id)).containsExactly("an away");
        binh.forget();
        ok(put("an", "/rooms/" + id, room("Đổi tên", "PUBLIC", 4)));
        binh.join("room:" + id).await("refused");
        assertThat(binh.frames("changed")).as("hears nothing more").isEmpty();
        assertThat(binh.isOpen()).as("other pages still work").isTrue();
    }

    @Test
    void aBlockBetweenHostAndGuestCutsTheGuest() {
        String id = together("an", "binh");
        var binh = visit("binh", id);
        block("an", "binh");
        assertThat(binh.await("removed").path("reason").asString()).isEqualTo("REMOVED");
    }

    @Test
    void closingTheRoomTellsEverybody() {
        String id = together("an", "binh");
        var binh = visit("binh", id);
        ok(delete("an", "/rooms/" + id));
        assertThat(binh.await("removed").path("reason").asString()).isEqualTo("CLOSED");
    }

    @Test
    void anEndedSessionLosesItsSocketAtTheNextCheck() {
        String id = together("an", "binh");
        var gone = visit("binh", id);
        var kept = visit("binh.tab", id);
        ENDED.add("binh");
        assertThat(gone.awaitClose()).isEqualTo(4401);
        assertThat(kept.isOpen()).as("another session").isTrue();
    }

    @Test
    void signingOutClosesTheSocketsOfThatSessionOnly() {
        String id = together("an", "binh");
        var one = visit("binh", id);
        var other = visit("binh.tab", id);
        ok(delete("binh", "/rooms/connections"));
        assertThat(one.awaitClose()).isEqualTo(4401);
        assertThat(other.isOpen()).isTrue();
    }

    @Test
    void aLockedAccountIsCutAtOnce() {
        String id = together("an", "binh");
        var binh = visit("binh", id);
        var event = new AccountLockedEvent(UUID.randomUUID(), UUID.fromString(userId("binh")));
        transaction.executeWithoutResult(status -> events.publishEvent(event));
        assertThat(binh.awaitClose()).isEqualTo(4401);
        eventually(() -> assertThat(people("an", id)).containsExactly("an away", "binh away"));
    }

    @Test
    void typingReachesTheOthersWithoutTheBlocked() {
        String id = together("an", "binh", "chi");
        block("binh", "chi");
        var an = visit("an", id);
        var binh = visit("binh", id);
        var chi = visit("chi", id);
        // The payload names somebody else; the session decides.
        binh.send(
                "{\"type\":\"typing\",\"topic\":\"room:"
                        + id
                        + "\",\"userId\":\""
                        + userId("an")
                        + "\"}");
        assertThat(an.await("typing").at("/data/userId").asString()).isEqualTo(userId("binh"));
        SocketClient.pause(200);
        assertThat(chi.frames("typing")).isEmpty();
        assertThat(binh.frames("typing")).isEmpty();
    }

    @Test
    void anInvitationShowsOnEveryPage() {
        befriend("an", "binh");
        String id = open("an", "PRIVATE", 4);
        var binh = connect("binh");
        binh.await("beat");
        ok(put("an", "/rooms/" + id + "/invites/" + userId("binh"), null));
        var data = binh.await("invited").path("data");
        assertThat(data.path("roomId").asString()).isEqualTo(id);
        assertThat(data.path("inviterName").asString()).isEqualTo("an");
    }

    @Test
    void aSilentClientIsDroppedAndAnAnsweringOneStays() {
        var silent = connect("an").mute();
        var alive = connect("binh");
        assertThat(silent.awaitClose()).isEqualTo(4408);
        assertThat(alive.isOpen()).isTrue();
        assertThat(alive.frames("beat").size()).isGreaterThan(2);
    }

    @Test
    void aSixthSocketClosesTheOldest() {
        var sockets = IntStream.range(0, 5).mapToObj(i -> connect("an." + i)).toList();
        sockets.getLast().await("beat");
        connect("an.5").await("beat");
        assertThat(sockets.getFirst().awaitClose()).isEqualTo(4409);
        assertThat(sockets.get(1).isOpen()).isTrue();
    }

    @Test
    void floodsHugeFramesAndNonsenseCloseTheSocket() {
        var nonsense = connect("an").send("not json");
        assertThat(nonsense.awaitClose()).isEqualTo(1003);
        var huge = connect("binh").send("{\"type\":\"" + "x".repeat(2000) + "\"}");
        assertThat(huge.awaitClose()).isEqualTo(1009);
        var flood = connect("flooder");
        for (int i = 0; i < 200 && flood.isOpen(); i++)
            try {
                flood.send("{\"type\":\"beat\"}");
            } catch (RuntimeException e) {
                break;
            }
        assertThat(flood.awaitClose()).isEqualTo(4429);
    }
}
