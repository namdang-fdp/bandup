package com.bandup.modules.room;

import com.bandup.SocketClient;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;

import tools.jackson.databind.JsonNode;

/** Study rooms and the alley, both open to everybody. */
abstract class AlleyTestBase extends RoomTestBase {
    @BeforeEach
    void openAlley() {
        level("ROOMS", "EVERYONE");
        level("CALLS", "EVERYONE");
        level("ALLEY", "EVERYONE");
        jdbc.update("DELETE FROM control.feature_person");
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

    protected record Page(String alley, String visit, JsonNode answer, SocketClient socket) {}

    protected int inside(String alley) {
        return jdbc.queryForObject(
                "SELECT count(*) FROM room.room_member WHERE room_id = ?::uuid AND left_at IS NULL",
                Integer.class,
                alley);
    }
}
