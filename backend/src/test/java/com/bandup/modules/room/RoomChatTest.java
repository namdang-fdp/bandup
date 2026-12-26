package com.bandup.modules.room;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;
import com.bandup.SocketClient;
import com.bandup.modules.room.service.RoomService;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.stream.IntStream;

/** Messages of a room, over HTTP and as they arrive in open pages. */
class RoomChatTest extends RoomTestBase {
    @Autowired RoomService rooms;

    private static String chat(String roomId) {
        return "/rooms/" + roomId + "/messages";
    }

    private Reply say(String user, String roomId, String text) {
        return say(user, roomId, text, UUID.randomUUID(), null);
    }

    private Reply say(String user, String roomId, String text, UUID clientId, String replyTo) {
        return post(
                user,
                chat(roomId),
                """
                {"clientId":"%s","content":"%s","replyToId":%s}
                """
                        .formatted(clientId, text, replyTo == null ? null : "\"" + replyTo + "\""));
    }

    private List<String> read(String user, String roomId) {
        return each(ok(get(user, chat(roomId))), "content");
    }

    private Reply react(String user, String roomId, String messageId, String kind) {
        return put(
                user,
                chat(roomId) + "/" + messageId + "/reaction",
                kind == null ? "{}" : "{\"kind\":\"" + kind + "\"}");
    }

    private static List<String> texts(SocketClient tab) {
        return tab.frames("message").stream()
                .map(frame -> frame.at("/data/content").asString(""))
                .toList();
    }

    @Test
    void aMessageArrivesInEveryOpenPage() {
        String id = together("anna", "binh");
        var anna = visit("anna", id);
        var binh = visit("binh", id);
        var sent = ok(say("anna", id, "Chào <b>cả nhà</b>"));
        for (var tab : List.of(anna, binh)) {
            var frame = tab.await("message").path("data");
            assertThat(frame.path("id")).isEqualTo(sent.path("id"));
            assertThat(frame.path("content").asString()).isEqualTo("Chào <b>cả nhà</b>");
            assertThat(frame.path("displayName").asString()).isEqualTo("anna");
        }
        assertThat(read("binh", id)).containsExactly("Chào <b>cả nhà</b>");
        refused(say("cuong", id, "x"), 404, "NOT_FOUND");
        refused(get("cuong", chat(id)), 404, "NOT_FOUND");
    }

    @Test
    void sendingTheSameAgainWritesItOnce() {
        String id = together("anna", "binh");
        var tab = visit("binh", id);
        var clientId = UUID.randomUUID();
        var first = ok(say("anna", id, "một", clientId, null));
        var again = ok(say("anna", id, "một", clientId, null));
        assertThat(again.path("id")).isEqualTo(first.path("id"));
        ok(say("anna", id, "hai"));
        tab.await("message", frame -> frame.at("/data/content").asString().equals("hai"));
        assertThat(texts(tab)).containsExactly("một", "hai");
        assertThat(read("anna", id)).containsExactly("hai", "một");
    }

    @Test
    void textHasAnEndAndABeginning() {
        String id = together("anna");
        refused(say("anna", id, "   "), 400, "INVALID_REQUEST");
        refused(say("anna", id, "x".repeat(1001)), 400, "INVALID_REQUEST");
        ok(say("anna", id, "x".repeat(1000)));
    }

    @Test
    void newcomersStartWithWhatIsSaidAfterThem() {
        String id = together("anna");
        ok(say("anna", id, "trước"));
        ok(enter("binh", id, null));
        ok(say("anna", id, "sau"));
        assertThat(read("binh", id)).containsExactly("sau");
        // Whoever comes back keeps what they had.
        ok(delete("binh", "/rooms/" + id + "/people/" + userId("binh")));
        refused(get("binh", chat(id)), 404, "NOT_FOUND");
        ok(enter("binh", id, null));
        assertThat(read("binh", id)).containsExactly("sau");
        String old =
                jdbc.queryForObject(
                        "SELECT id FROM room.room_message WHERE content = 'trước'", String.class);
        refused(react("binh", id, old, "LIKE"), 404, "NOT_FOUND");
        refused(say("binh", id, "?", UUID.randomUUID(), old), 404, "NOT_FOUND");
    }

    @Test
    void blockedLearnersDoNotReadEachOther() {
        String id = together("chi", "anna", "binh");
        var anna = visit("anna", id);
        var binh = visit("binh", id);
        var chi = visit("chi", id);
        block("anna", "binh");
        var hers = ok(say("anna", id, "của Anna"));
        ok(say("binh", id, "của Bình"));
        String answer =
                ok(say("chi", id, "trả lời", UUID.randomUUID(), hers.path("id").asString()))
                        .path("id")
                        .asString();
        ok(react("binh", id, answer, "LIKE"));
        for (var tab : List.of(anna, binh, chi))
            tab.await("message", frame -> !frame.at("/data/reactions").isEmpty());

        assertThat(texts(anna)).contains("của Anna").doesNotContain("của Bình");
        assertThat(texts(binh)).contains("của Bình").doesNotContain("của Anna");
        assertThat(texts(chi)).contains("của Anna", "của Bình");
        assertThat(binh.frames("message").toString()).doesNotContain("của Anna");
        assertThat(
                        chi.await("message", f -> f.at("/data/replyTo/id").isString())
                                .at("/data/replyTo/content")
                                .asString())
                .isEqualTo("của Anna");

        assertThat(read("anna", id)).containsExactly("trả lời", "của Anna");
        assertThat(read("binh", id)).containsExactly("trả lời", "của Bình");
        var forBinh = ok(get("binh", chat(id))).get(0);
        assertThat(forBinh.at("/replyTo/content").isNull()).isTrue();
        assertThat(forBinh.at("/replyTo/displayName").isNull()).isTrue();
        assertThat(ok(get("anna", chat(id))).get(0).path("reactions")).isEmpty();
        refused(react("binh", id, hers.path("id").asString(), "LIKE"), 404, "NOT_FOUND");
    }

    @Test
    void onlyTheAuthorEditsAndOnlyForAWhile() {
        String id = together("anna", "binh");
        var tab = visit("anna", id);
        String message = ok(say("binh", id, "sai")).path("id").asString();
        String path = chat(id) + "/" + message;
        refused(put("anna", path, "{\"content\":\"x\"}"), 404, "NOT_FOUND");
        var edited = ok(put("binh", path, "{\"content\":\"đúng\"}"));
        assertThat(edited.path("editedAt").isNull()).isFalse();
        tab.await("message", frame -> frame.at("/data/content").asString("").equals("đúng"));
        jdbc.update("UPDATE room.room_message SET created_at = created_at - interval '16 minutes'");
        refused(put("binh", path, "{\"content\":\"muộn\"}"), 409, "MESSAGE_TOO_OLD");
    }

    @Test
    void deletingErasesTheWords() {
        String id = together("anna", "binh", "chi");
        var tab = visit("chi", id);
        String message = ok(say("binh", id, "bí mật")).path("id").asString();
        ok(react("chi", id, message, "WOW"));
        ok(say("chi", id, "ừ", UUID.randomUUID(), message));
        String path = chat(id) + "/" + message;
        refused(delete("chi", path), 403, "NOT_HOST");
        ok(delete("anna", path));
        ok(delete("binh", path));
        tab.await("message", frame -> frame.at("/data/deleted").asBoolean());
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM room.room_message WHERE content LIKE '%bí mật%'",
                                Integer.class))
                .isZero();
        var list = ok(get("chi", chat(id)));
        assertThat(list.toString()).doesNotContain("bí mật");
        assertThat(list.get(1).path("deleted").asBoolean()).isTrue();
        assertThat(list.get(1).path("reactions")).isEmpty();
        refused(put("binh", path, "{\"content\":\"x\"}"), 404, "NOT_FOUND");
        refused(react("chi", id, message, "LIKE"), 404, "NOT_FOUND");
    }

    @Test
    void oneReactionPerPerson() {
        String id = together("anna", "binh");
        String message = ok(say("anna", id, "xong rồi")).path("id").asString();
        ok(react("binh", id, message, "LIKE"));
        ok(react("anna", id, message, "CHEER"));
        var both = ok(react("binh", id, message, "CHEER")).path("reactions");
        assertThat(both).hasSize(1);
        assertThat(both.get(0).path("userIds")).hasSize(2);
        assertThat(ok(react("binh", id, message, null)).at("/reactions/0/userIds")).hasSize(1);
        refused(react("binh", id, message, "BOMB"), 400, "INVALID_REQUEST");
    }

    @Test
    void theListTellsHowMuchIsNew() {
        String id = together("anna", "binh");
        String first = ok(say("anna", id, "một")).path("id").asString();
        String second = ok(say("anna", id, "hai")).path("id").asString();
        assertThat(unread("binh")).isEqualTo(2);
        assertThat(unread("anna")).isZero();
        ok(put("binh", "/rooms/" + id + "/read", "{\"messageId\":\"" + first + "\"}"));
        assertThat(unread("binh")).isEqualTo(1);
        ok(put("binh", "/rooms/" + id + "/read", "{\"messageId\":\"" + second + "\"}"));
        ok(put("binh", "/rooms/" + id + "/read", "{\"messageId\":\"" + first + "\"}"));
        assertThat(unread("binh")).isZero();
    }

    private int unread(String user) {
        return ok(get(user, "/rooms?view=MINE")).get(0).path("unread").asInt();
    }

    @Test
    void longChatsComeInPages() {
        String id = together("anna");
        String user = userId("anna");
        IntStream.range(0, 60)
                .forEach(i ->
                        jdbc.update(
                                "INSERT INTO room.room_message (id, room_id, user_id, client_id, content, created_at)"
                                        + " VALUES (?::uuid, ?::uuid, ?::uuid, ?, ?, now())",
                                "01900000-0000-7000-8000-%012d".formatted(i),
                                id,
                                user,
                                UUID.randomUUID(),
                                "m" + i));
        var newest = ok(get("anna", chat(id)));
        assertThat(newest).hasSize(50);
        assertThat(newest.get(0).path("content").asString()).isEqualTo("m59");
        var older = ok(get("anna", chat(id) + "?before=" + newest.get(49).path("id").asString()));
        assertThat(each(older, "content")).hasSize(10).startsWith("m9").endsWith("m0");
    }

    @Test
    void tooFastIsStopped() {
        String id = together("anna");
        IntStream.range(0, 20).forEach(i -> ok(say("anna", id, "m" + i)));
        refused(say("anna", id, "m20"), 429, "RATE_LIMITED");
    }

    @Test
    void oldMessagesGoAway() {
        String id = together("anna", "binh");
        String old = ok(say("anna", id, "cũ")).path("id").asString();
        ok(react("binh", id, old, "LIKE"));
        ok(say("anna", id, "mới", UUID.randomUUID(), old));
        jdbc.update(
                "UPDATE room.room_message SET created_at = now() - interval '91 days' WHERE id = ?::uuid",
                old);
        rooms.keep(Instant.now());
        assertThat(read("anna", id)).containsExactly("mới");
        assertThat(ok(get("anna", chat(id))).get(0).path("replyTo").isNull()).isTrue();
    }

    @Test
    void typingIsShownToTheOthersOnly() {
        String id = together("binh", "anna", "chi");
        var anna = visit("anna", id);
        var binh = visit("binh", id);
        var chi = visit("chi", id);
        block("chi", "anna");
        anna.send("{\"type\":\"typing\",\"topic\":\"room:" + id + "\"}");
        assertThat(binh.await("typing").at("/data/userId").asString()).isEqualTo(userId("anna"));
        SocketClient.pause(200);
        assertThat(anna.frames("typing")).isEmpty();
        assertThat(chi.frames("typing")).isEmpty();
    }
}
