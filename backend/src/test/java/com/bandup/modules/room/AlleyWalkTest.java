package com.bandup.modules.room;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.SocketClient;

import org.junit.jupiter.api.Test;

import java.time.Duration;

/** What people in one alley see of each other. */
class AlleyWalkTest extends AlleyTestBase {
    private static final Duration TICKS = Duration.ofMillis(700);

    @Test
    void everybodySeesWhoMovesAndANewPageSeesEverybody() {
        var an = page("an").look().walk(1, -2);
        var binh = page("binh").look();
        binh.sees(userId("an"), 1);
        binh.walk(0.5, -3);
        var seen = an.sees(userId("binh"), 0.5);
        assertThat(seen.path("place").asString()).isEqualTo("ALLEY");
        assertThat(seen.path("z").asDouble()).isEqualTo(-3);
        assertThat(seen.path("seat").asBoolean(true)).isFalse();
        assertThat(seen.has("gone")).isFalse();
    }

    @Test
    void nothingIsSentWhileEverybodyStandsStill() {
        var an = page("an").look().walk(1, -2);
        an.sees(userId("an"), 1);
        SocketClient.pause(TICKS.toMillis());
        an.socket().forget();
        SocketClient.pause(TICKS.toMillis());
        assertThat(an.socket().frames("people")).isEmpty();
    }

    @Test
    void impossibleStepsAreDroppedAndTheConnectionStays() {
        var an = page("an").look().walk(1, -2);
        an.sees(userId("an"), 1);
        an.walk(1, -45).walk(400, 0).walk("ROOF", 1, -2.1);
        an.socket().send("{\"type\":\"move\",\"topic\":\"alley:" + an.alley() + "\"}");
        an.walk(1.1, -2);
        an.sees(userId("an"), 1.1);
        assertThat(
                        an.socket().frames("people").stream()
                                .flatMap(f -> f.path("data").valueStream())
                                .map(at -> at.path("z").asDouble()))
                .containsOnly(-2.0);
        assertThat(an.socket().isOpen()).isTrue();
    }

    @Test
    void tooManyMovesAreDroppedButNeverCloseTheConnection() {
        var an = page("an").look();
        for (int i = 0; i < 500; i++) an.walk(1 + i % 2 / 10.0, -2);
        SocketClient.pause(TICKS.toMillis());
        assertThat(an.socket().isOpen()).isTrue();
        // The other limit still has room: the page can ask again.
        an.socket().forget();
        an.look();
        an.socket().await("people");
    }

    @Test
    void onlyTheNewestPageMovesTheLearner() {
        var old = page("an").look().walk(1, -2);
        old.sees(userId("an"), 1);
        var fresh = page("an.tab").look();
        old.walk(1.5, -2);
        fresh.walk(0.5, -2);
        fresh.sees(userId("an"), 0.5);
        assertThat(
                        fresh.socket().frames("people").stream()
                                .flatMap(f -> f.path("data").valueStream())
                                .map(at -> at.path("x").asDouble()))
                .doesNotContain(1.5);
    }

    @Test
    void whoLeavesIsGone() {
        var an = page("an").look();
        var binh = page("binh").look().walk(0.5, -3);
        an.sees(userId("binh"), 0.5);
        ok(delete("binh", "/alleys/" + binh.alley() + "/visits/" + binh.visit()));
        an.loses(userId("binh"));
    }

    @Test
    void aBlockHidesBothAtOnceAndNobodyElse() {
        var an = page("an").look().walk(1, -2);
        var binh = page("binh").look().walk(0.5, -3);
        var chi = page("chi").look();
        an.sees(userId("binh"), 0.5);
        binh.sees(userId("an"), 1);
        block("an", "binh");
        an.loses(userId("binh"));
        binh.loses(userId("an"));
        an.socket().forget();
        binh.socket().forget();
        an.walk(1.2, -2);
        binh.walk(0.7, -3);
        chi.sees(userId("an"), 1.2);
        chi.sees(userId("binh"), 0.7);
        an.sees(userId("an"), 1.2);
        assertThat(an.heardOf()).containsExactly(userId("an"));
        assertThat(binh.look().heardOf()).doesNotContain(userId("an"));
    }

    @Test
    void whereSomebodyWalksIsInNoTable() {
        var an = page("an").look().walk(1.23, -2);
        an.sees(userId("an"), 1.23);
        assertThat(
                        jdbc.queryForList(
                                "SELECT table_name || '.' || column_name FROM information_schema.columns"
                                        + " WHERE table_schema = 'room' AND data_type IN"
                                        + " ('double precision', 'real', 'point')",
                                String.class))
                .isEmpty();
    }

    @Test
    void whoComesWithoutTheSceneGetsAPlaceByTheWell() {
        var walker = page("an").look().walk(0, -2);
        var phone = page("binh").look();
        phone.sees(userId("an"), 0);
        // Only the page that has the learner may sit down.
        phone.socket()
                .send(
                        "{\"type\":\"bench\",\"topic\":\"alley:%s\",\"visitId\":\"%s\"}"
                                .formatted(phone.alley(), walker.visit()));
        phone.socket()
                .send(
                        "{\"type\":\"bench\",\"topic\":\"alley:%s\",\"visitId\":\"%s\"}"
                                .formatted(phone.alley(), phone.visit()));
        var seen = walker.sees(userId("binh"), -10.35);
        assertThat(seen.path("seat").asBoolean()).isTrue();
        // They hear where they are themselves too.
        phone.sees(userId("binh"), -10.35);
        // From there a step is a step like any other.
        phone.walk(0, 0);
        phone.walk(-10, -50);
        walker.sees(userId("binh"), -10);
    }
}
