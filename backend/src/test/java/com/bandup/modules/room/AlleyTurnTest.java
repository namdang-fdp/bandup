package com.bandup.modules.room;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.when;

import com.bandup.modules.practice.api.PracticeApi;
import com.bandup.modules.practice.api.dto.SpeakingTurn;
import com.bandup.modules.room.service.AlleyTurnService;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import tools.jackson.databind.JsonNode;

import java.util.Collection;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/** Who waits for the speaking room, told by a stand-in for practice, whose own tests cover it. */
class AlleyTurnTest extends AlleyTestBase {
    @MockitoBean PracticeApi practice;
    @Autowired AlleyTurnService service;
    private final Map<UUID, SpeakingTurn> turns = new ConcurrentHashMap<>();

    @BeforeEach
    void askTheMap() {
        turns.clear();
        when(practice.speakingTurns(anyCollection()))
                .thenAnswer(call -> {
                    var asked = new ConcurrentHashMap<>(turns);
                    asked.keySet().retainAll(call.<Collection<UUID>>getArgument(0));
                    return asked;
                });
    }

    private void turn(String user, String state, int place) {
        turns.put(UUID.fromString(userId(user)), new SpeakingTurn(state, place));
    }

    private JsonNode sign(String reader, String alley, String person) {
        return ok(get(reader, "/alleys/" + alley + "/people"))
                .valueStream()
                .filter(row -> row.path("userId").asString().equals(userId(person)))
                .findFirst()
                .orElseThrow();
    }

    /** Nobody shows more than their name until they have a public page. */
    private void publish(String user) {
        jdbc.update(
                "UPDATE identity.app_user SET handle = ?, visible = true WHERE id = ?::uuid",
                user + "-page",
                userId(user));
    }

    @Test
    void anAlleyHearsWhenSomebodyInItMovesOn() {
        var an = page("an");
        page("binh");
        publish("binh");
        an.socket().await("changed");
        int before = changes(an);
        turn("chi", "CALLED", 0);
        service.tick();
        assertThat(changes(an)).as("chi is not here").isEqualTo(before);
        assertThat(sign("an", an.alley(), "binh").path("speaking").isNull()).isTrue();

        turn("binh", "WAITING", 2);
        service.tick();
        await().untilAsserted(() -> assertThat(changes(an)).isGreaterThan(before));
        var sign = sign("an", an.alley(), "binh");
        assertThat(sign.path("speaking").asString()).isEqualTo("WAITING");
        assertThat(sign.path("place").asInt()).isEqualTo(2);

        turn("binh", "CALLED", 0);
        sign = sign("an", an.alley(), "binh");
        assertThat(sign.path("speaking").asString()).isEqualTo("CALLED");
        assertThat(sign.path("place").isNull()).isTrue();
    }

    private static int changes(Page page) {
        return page.socket().frames("changed").size();
    }

    @Test
    void whoShowsOnlyTheirNameSeesTheirOwnTurnAlone() {
        String alley = stroll("an");
        stroll("binh");
        ok(put("binh", "/alleys/choice", "{\"nameOnly\":true}"));
        turn("binh", "WAITING", 1);
        assertThat(sign("an", alley, "binh").path("speaking").isNull()).isTrue();
        assertThat(sign("binh", alley, "binh").path("place").asInt()).isEqualTo(1);
    }
}
