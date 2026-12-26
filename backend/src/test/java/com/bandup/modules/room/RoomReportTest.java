package com.bandup.modules.room;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.ApiClient.Reply;
import com.bandup.modules.room.service.ReportService;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import tools.jackson.databind.JsonNode;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** From a report to what an administrator does about it. */
class RoomReportTest extends RoomTestBase {
    private static final String ADMIN = "/admin/rooms";

    @Autowired ReportService reports;

    private static String about(String userId, String messageId, String reason) {
        return """
        {"userId":%s,"messageId":%s,"reason":"%s","note":" Xem giúp "}
        """
                .formatted(quoted(userId), quoted(messageId), reason);
    }

    private static String quoted(String id) {
        return id == null ? null : "\"" + id + "\"";
    }

    private Reply report(String user, String roomId, String body) {
        return post(user, "/rooms/" + roomId + "/reports", body);
    }

    private String say(String user, String roomId, String text) {
        return ok(post(
                        user,
                        "/rooms/" + roomId + "/messages",
                        "{\"clientId\":\"%s\",\"content\":\"%s\"}"
                                .formatted(UUID.randomUUID(), text)))
                .path("id")
                .asString();
    }

    private List<String> read(String user, String roomId) {
        return each(ok(get(user, "/rooms/" + roomId + "/messages")), "content");
    }

    private void admin(String user) {
        userId(user);
        jdbc.update(
                "INSERT INTO identity.user_role (user_id, role_id, granted_at)"
                        + " SELECT u.id, r.id, now() FROM identity.app_user u, identity.role r"
                        + " WHERE u.auth_user_id = ? AND r.code = 'ADMIN'",
                user);
    }

    private JsonNode queue() {
        return ok(get("boss", ADMIN + "/reports"));
    }

    @Test
    void aReportedMessageKeepsItsTextAndDisappearsForTheReporter() {
        String id = together("anna", "binh", "cuong");
        var tab = visit("cuong", id);
        String bad = say("binh", id, "Lời khó nghe");
        String answer = say("anna", id, "Thôi nào");
        ok(report("cuong", id, about(null, bad, "HARASSMENT")));
        assertThat(read("cuong", id)).containsExactly("Thôi nào");
        assertThat(read("anna", id)).containsExactly("Thôi nào", "Lời khó nghe");
        refused(
                put(
                        "cuong",
                        "/rooms/" + id + "/messages/" + bad + "/reaction",
                        "{\"kind\":\"LIKE\"}"),
                404,
                "NOT_FOUND");
        // Nor does it come back when somebody changes it.
        tab.forget();
        ok(delete("binh", "/rooms/" + id + "/messages/" + bad));
        ok(delete("anna", "/rooms/" + id + "/messages/" + answer));
        tab.await("message", frame -> frame.at("/data/id").asString().equals(answer));
        assertThat(tab.frames("message")).hasSize(1);

        admin("boss");
        var seen = queue().get(0);
        assertThat(seen.path("kind").asString()).isEqualTo("MESSAGE");
        assertThat(seen.path("messageText").asString()).isEqualTo("Lời khó nghe");
        assertThat(seen.path("messageShown").asBoolean()).isFalse();
        assertThat(seen.at("/person/displayName").asString()).isEqualTo("binh");
        assertThat(seen.path("reporterName").asString()).isEqualTo("cuong");
        assertThat(seen.path("note").asString()).isEqualTo("Xem giúp");
    }

    @Test
    void aReportedPersonIsHiddenInCalls() {
        String id = together("anna", "binh", "cuong");
        ok(report("cuong", id, about(userId("binh"), null, "SEXUAL")));
        assertThat(
                        jdbc.queryForObject(
                                "SELECT count(*) FROM room.call_hidden WHERE user_id = ?::uuid AND hidden_id = ?::uuid",
                                Integer.class,
                                userId("cuong"),
                                userId("binh")))
                .isOne();
    }

    @Test
    void onlyWhatTheReporterKnowsCanBeReported() {
        String id = together("anna", "binh");
        String mine = say("anna", id, "Của mình");
        refused(report("anna", id, about(userId("anna"), null, "SPAM")), 404, "NOT_FOUND");
        refused(report("anna", id, about(null, mine, "SPAM")), 404, "NOT_FOUND");
        refused(report("anna", id, about(userId("cuong"), null, "SPAM")), 404, "NOT_FOUND");
        refused(report("cuong", id, about(userId("binh"), null, "SPAM")), 404, "NOT_FOUND");
        refused(report("cuong", id, about(null, mine, "SPAM")), 404, "NOT_FOUND");
        refused(report("binh", id, about(userId("anna"), mine, "SPAM")), 400, "INVALID_REQUEST");
        refused(report("binh", id, about(null, mine, "BORING")), 400, "INVALID_REQUEST");
        // An open door can be reported from outside, a closed one is not there.
        ok(report("cuong", id, about(null, null, "SPAM")));
        String closed = open("dung", "PRIVATE", 5);
        refused(report("cuong", closed, about(null, null, "SPAM")), 404, "NOT_FOUND");
        assertThat(each(ok(get("cuong", "/rooms?view=DISCOVER")), "id")).doesNotContain(id);
        assertThat(each(ok(get("dung", "/rooms?view=DISCOVER")), "id")).contains(id);
    }

    @Test
    void twiceIsOnceAndTenADayAreEnough() throws Exception {
        String id = together("anna", "binh");
        String body = about(userId("binh"), null, "SPAM");
        List<Reply> replies =
                atOnce(List.of(() -> report("anna", id, body), () -> report("anna", id, body)));
        replies.forEach(RoomTestBase::ok);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM room.room_report", Integer.class))
                .isOne();
        refused(sixMore(id), 429, "RATE_LIMITED");
    }

    private Reply sixMore(String roomId) {
        Reply last = null;
        for (int i = 0; i < 6; i++)
            last = report("anna", roomId, about(null, say("binh", roomId, "Tin " + i), "SPAM"));
        return last;
    }

    @Test
    void onlyAdministratorsHandleReports() {
        String id = together("anna", "binh");
        ok(report("anna", id, about(userId("binh"), null, "SPAM")));
        for (String path :
                List.of(ADMIN, ADMIN + "/reports", ADMIN + "/totals", ADMIN + "/call-locks"))
            refused(get("anna", path), 403, "FORBIDDEN");
        refused(delete("anna", ADMIN + "/" + id), 403, "FORBIDDEN");
        refused(put("anna", ADMIN + "/call-locks/" + userId("binh"), null), 403, "FORBIDDEN");

        admin("boss");
        // They get no way into the chat.
        refused(get("boss", "/rooms/" + id + "/messages"), 404, "NOT_FOUND");
        String report = queue().get(0).path("id").asString();
        ok(put("boss", ADMIN + "/reports/" + report, "{\"status\":\"DISMISSED\"}"));
        assertThat(queue()).isEmpty();
        var handled = ok(get("boss", ADMIN + "/reports?handled=true")).get(0);
        assertThat(handled.path("handledByName").asString()).isEqualTo("boss");
        assertThat(handled.path("status").asString()).isEqualTo("DISMISSED");
        ok(put("boss", ADMIN + "/reports/" + report, "{\"status\":\"OPEN\"}"));
        assertThat(queue()).hasSize(1);
        refused(
                put("boss", ADMIN + "/reports/" + UUID.randomUUID(), "{\"status\":\"RESOLVED\"}"),
                404,
                "NOT_FOUND");
    }

    @Test
    void anAdministratorDeletesTheReportedMessage() {
        String id = together("anna", "binh");
        var tab = visit("binh", id);
        String bad = say("binh", id, "Quảng cáo");
        ok(report("anna", id, about(null, bad, "SPAM")));
        ok(report("anna", id, about(null, null, "SPAM")));
        admin("boss");
        String aboutRoom = queue().get(1).path("id").asString();
        refused(delete("boss", ADMIN + "/reports/" + aboutRoom + "/message"), 404, "NOT_FOUND");
        String report = queue().get(0).path("id").asString();
        assertThat(queue().get(0).path("messageShown").asBoolean()).isTrue();
        ok(delete("boss", ADMIN + "/reports/" + report + "/message"));
        ok(delete("boss", ADMIN + "/reports/" + report + "/message"));
        tab.await("message", frame -> frame.at("/data/deleted").asBoolean(false));
        assertThat(queue().get(0).path("messageText").asString()).isEqualTo("Quảng cáo");
        assertThat(queue().get(0).path("messageShown").asBoolean()).isFalse();
    }

    @Test
    void anAdministratorClosesARoom() {
        String id = together("anna", "binh");
        var tab = visit("binh", id);
        ok(report("binh", id, about(null, null, "OTHER")));
        admin("boss");
        var row = ok(get("boss", ADMIN + "?q=anna")).get(0);
        assertThat(row.path("members").asInt()).isEqualTo(2);
        assertThat(row.path("present").asInt()).isOne();
        assertThat(row.path("openReports").asInt()).isOne();
        assertThat(row.has("code")).isFalse();
        ok(delete("boss", ADMIN + "/" + id));
        assertThat(tab.await("removed").path("reason").asString()).isEqualTo("MODERATED");
        refused(get("anna", "/rooms/" + id), 404, "NOT_FOUND");
        refused(delete("boss", ADMIN + "/" + id), 404, "NOT_FOUND");
        assertThat(ok(get("boss", ADMIN))).isEmpty();
        assertThat(ok(get("boss", ADMIN + "?status=CLOSED"))).hasSize(1);
    }

    @Test
    void anAdministratorKeepsSomebodyOutOfCalls() {
        String id = together("anna", "binh");
        var tab = visit("binh", id);
        String seats = "/rooms/" + id + "/call/seats";
        ok(post("binh", seats, null));
        admin("boss");
        String lock = ADMIN + "/call-locks/" + userId("binh");
        ok(put("boss", lock, null));
        ok(put("boss", lock, null));
        assertThat(tab.await("call-ended").at("/data/reason").asString()).isEqualTo("LOCKED");
        refused(post("binh", seats, null), 403, "CALL_LOCKED");
        assertThat(each(ok(get("boss", ADMIN + "/call-locks")), "displayName"))
                .containsExactly("binh");
        ok(delete("boss", lock));
        ok(delete("boss", lock));
        ok(post("binh", seats, null));
        refused(put("boss", ADMIN + "/call-locks/" + UUID.randomUUID(), null), 404, "NOT_FOUND");
    }

    @Test
    void theTotalsCountRoomsPeopleAndBytes() {
        String id = together("anna", "binh");
        together("binh");
        visit("anna", id);
        ok(press("anna", id, "START"));
        rewind(5);
        ok(post("anna", "/rooms/" + id + "/call/seats", null));
        jdbc.update(
                "INSERT INTO room.call_usage (hour, kind, bytes) VALUES (date_trunc('hour', now()), 'VIDEO', ?)",
                910_000_000_000L);
        admin("boss");
        var totals = ok(get("boss", ADMIN + "/totals"));
        assertThat(totals.path("openRooms").asInt()).isEqualTo(2);
        assertThat(totals.path("members").asInt()).isEqualTo(2);
        // Pages of the last test may take a moment to go.
        eventually(() ->
                assertThat(ok(get("boss", ADMIN + "/totals")).path("present").asInt()).isOne());
        assertThat(totals.path("calling").asInt()).isOne();
        assertThat(totals.path("focusSeconds").asLong()).isBetween(300L, 320L);
        assertThat(totals.at("/calls/mode").asString()).isEqualTo("AUDIO_ONLY");
        assertThat(totals.at("/calls/estimated").asLong()).isEqualTo(910_000_000_000L);
        assertThat(totals.at("/calls/measured").isNull()).isTrue();
        assertThat(totals.at("/calls/videoCap").asLong()).isEqualTo(900_000_000_000L);
        assertThat(totals.at("/calls/audioCap").asLong()).isEqualTo(980_000_000_000L);
    }

    @Test
    void whoReportedIsForgottenAfterNinetyDays() {
        String id = together("anna", "binh");
        String bad = say("binh", id, "Quảng cáo");
        ok(report("anna", id, about(null, bad, "SPAM")));
        ok(report("anna", id, about(userId("binh"), null, "SPAM")));
        admin("boss");
        String report = queue().get(0).path("id").asString();
        ok(put("boss", ADMIN + "/reports/" + report, "{\"status\":\"RESOLVED\"}"));
        reports.keep(Instant.now().plus(Duration.ofDays(89)));
        String handled = ADMIN + "/reports?handled=true";
        assertThat(ok(get("boss", handled)).at("/0/reporterName").asString()).isEqualTo("anna");
        reports.keep(Instant.now().plus(Duration.ofDays(91)));
        var old = ok(get("boss", handled)).get(0);
        for (String field : List.of("reporterName", "messageText", "note"))
            assertThat(old.path(field).isNull()).as(field).isTrue();
        assertThat(old.path("reason").asString()).isEqualTo("SPAM");
        // One nobody has looked at stays as it is.
        assertThat(queue().get(0).path("note").asString()).isEqualTo("Xem giúp");
    }
}
