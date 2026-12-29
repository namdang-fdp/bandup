package com.bandup.modules.room;

import com.bandup.SocketClient;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;

import tools.jackson.databind.JsonNode;

import java.util.Set;
import java.util.function.Predicate;
import java.util.stream.Collectors;

/** Study rooms and the alley, both open to everybody. */
abstract class AlleyTestBase extends RoomTestBase {
    @BeforeEach
    void openAlley() {
        level("ROOMS", "EVERYONE");
        level("CALLS", "EVERYONE");
        level("ALLEY", "EVERYONE");
        jdbc.update("DELETE FROM control.feature_person");
        jdbc.update("DELETE FROM room.alley_choice");
        jdbc.update("DELETE FROM engagement.daily_activity");
        jdbc.update("DELETE FROM engagement.league_member");
    }

    @AfterEach
    void closeAlley() {
        // Other tests share the database, and there it is off, as on a new site.
        level("ROOMS", "EVERYONE");
        level("CALLS", "EVERYONE");
        level("ALLEY", "OFF");
    }

    protected void level(String feature, String level) {
        jdbc.update("UPDATE control.feature SET level = ? WHERE code = ?", level, feature);
    }

    /** Enters and returns the alley's id. */
    protected String stroll(String user) {
        return ok(post(user, "/alleys/enter", null)).path("id").asString();
    }

    /** A page that shows the alley, and the answer it got. */
    protected Page page(String cookie) {
        var visit = ok(post(cookie, "/alleys/enter", null));
        String id = visit.path("id").asString();
        var socket = connect(cookie).join("alley:" + id);
        socket.await("joined");
        return new Page(id, visit.path("visitId").asString(), visit, socket);
    }

    protected record Page(String alley, String visit, JsonNode answer, SocketClient socket) {
        Page walk(double x, double z) {
            return walk("ALLEY", x, z);
        }

        Page walk(String place, double x, double z) {
            socket.send(
                    """
                    {"type":"move","topic":"alley:%s","visitId":"%s","place":"%s","x":%s,"z":%s,
                    "face":1.5,"pace":1,"air":0,"seat":false}\
                    """
                            .formatted(alley, visit, place, x, z));
            return this;
        }

        Page look() {
            socket.send("{\"type\":\"look\",\"topic\":\"alley:" + alley + "\"}");
            return this;
        }

        /** Waits until this page hears that somebody stands at x. */
        JsonNode sees(String userId, double x) {
            return walker(userId, at -> at.path("x").asDouble(1e9) == x);
        }

        JsonNode loses(String userId) {
            return walker(userId, at -> at.path("gone").asBoolean(false));
        }

        private JsonNode walker(String userId, Predicate<JsonNode> matches) {
            Predicate<JsonNode> them =
                    at -> at.path("id").asString().equals(userId) && matches.test(at);
            var frame = socket.await("people", f -> f.path("data").valueStream().anyMatch(them));
            return frame.path("data").valueStream().filter(them).findFirst().orElseThrow();
        }

        /** Everybody it ever heard of. */
        Set<String> heardOf() {
            return socket.frames("people").stream()
                    .flatMap(f -> f.path("data").valueStream())
                    .map(at -> at.path("id").asString())
                    .collect(Collectors.toSet());
        }
    }

    protected int inside(String alley) {
        return jdbc.queryForObject(
                "SELECT count(*) FROM room.room_member WHERE room_id = ?::uuid AND left_at IS NULL",
                Integer.class,
                alley);
    }
}
