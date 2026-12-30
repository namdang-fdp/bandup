package com.bandup.modules.practice.speaking;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.infrastructure.side.Side;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Collections;

/** A session stays on the side where it began, whichever side serves by then. */
class SpeakingSideTest extends SpeakingTestBase {
    @Autowired Side side;

    // Not a property: that starts another application, which takes the jobs of the shared one.
    @BeforeEach
    void beSideA() {
        ReflectionTestUtils.setField(side, "mine", "a");
        serve("a");
    }

    @AfterEach
    void beAloneAgain() {
        ReflectionTestUtils.setField(side, "mine", "");
        serve(null);
    }

    private void serve(String name) {
        jdbc.update(
                "UPDATE platform.deployment SET serving = ?, changed_at = now() - interval '1 hour'",
                name);
    }

    private String path(String session) {
        return of("learner", "POST", session, "/ticket").data().path("path").asString();
    }

    @Test
    void whoIsInsideComesBackToTheOldSide() {
        String id = id(begun());
        ticket(id);
        assertThat(path(id)).isEqualTo("/ws/speaking/a");
        assertThat(exchange(ticket(id), "a").status()).isEqualTo(200);

        serve("b");
        assertThat(path(id)).isEqualTo("/ws/speaking/a");
        String ticket = ticket(id);
        // An old page only knows /ws/speaking, which leads to the new side.
        assertThat(exchange(ticket, "b").error()).isEqualTo("WRONG_SIDE");
        assertThat(read(id).path("status").asString()).isEqualTo("LIVE");
        // Nothing was used up by that.
        var again = exchange(ticket, "a");
        assertThat(again.status()).isEqualTo(200);
        assertThat(again.data().path("resumed").asBoolean()).isTrue();
        said(id, 1, "I live in Hanoi");
        assertThat(end(id, "COMPLETED").status()).isEqualTo(200);
        assertThat(read(id).path("status").asString()).isEqualTo("ENDED");
    }

    @Test
    void whoWasOnlyCalledEntersTheNewSide() {
        String id = id(begun());
        String early = ticket(id);
        serve("b");
        assertThat(exchange(early, "a").error()).isEqualTo("WRONG_SIDE");
        assertThat(read(id).path("status").asString()).isEqualTo("CREATED");
        assertThat(path(id)).isEqualTo("/ws/speaking/b");
        assertThat(exchange(ticket(id), "b").status()).isEqualTo(200);
    }

    @Test
    void theFreeKeyIsGivenToOneRoomOnBothSides() {
        String first = id(begun());
        assertThat(exchange(ticket(first), "a").data().path("accounts").toString())
                .isEqualTo("[\"FREE\",\"PAID\"]");
        serve("b");
        subscribe("other", "PRO");
        String second = id(begin("other", published(vstepSpeaking()), "EXAM", null).data());
        assertThat(queue("other", second, false).status()).isEqualTo(200);
        assertThat(keys("other", second)).isEqualTo("[\"PAID\"]");
        assertThat(end(first, "COMPLETED").status()).isEqualTo(200);
        assertThat(end(second, "BUSY").status()).isEqualTo(200);
        assertThat(
                        jdbc.queryForList(
                                "SELECT side FROM practice.speaking_session WHERE id = ?::uuid",
                                String.class,
                                second))
                .isEqualTo(Collections.singletonList(null));
    }

    private String keys(String user, String session) {
        String ticket = of(user, "POST", session, "/ticket").data().path("ticket").asString();
        return exchange(ticket, "b").data().path("accounts").toString();
    }
}
