package com.bandup.modules.room.policy;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;
import java.util.Collection;
import java.util.Collections;
import java.util.Comparator;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/**
 * The numbers of docs/superpowers/specs/2026-12-29-shared-alley-design.md, and which alley somebody
 * gets.
 *
 * @param people how many fit in one alley
 * @param empty after how long without anybody an alley closes
 * @param lost how long somebody may be in an alley without a connection, after a restart or when
 *     the page never connected
 * @param messagesKept after how long its chat is deleted
 * @param staysKept how long it is known who was in an alley
 * @param sweep how often those two are looked for
 * @param tick how often an alley hears who moved
 * @param earshot metres from which on nobody gets a voice, whatever their browser asks for. The
 *     screens ask within 10 and stop at 13
 * @param listen how often voices of people who walked apart are looked for
 * @param turns how often it is looked who waits for the speaking room
 * @param reporters how many different people it takes to silence somebody, within {@code reported}
 * @param gesture the least time between two gestures of one person
 */
@ConfigurationProperties("bandup.room.alley")
public record AlleyPolicy(
        int people,
        Duration empty,
        Duration lost,
        Duration messagesKept,
        Duration staysKept,
        Duration sweep,
        Duration tick,
        double earshot,
        Duration listen,
        Duration turns,
        int reporters,
        Duration reported,
        Duration gesture) {
    /** Longer than in a room, it would not fit over a head. */
    public static final int MESSAGE_LENGTH = 200;

    /** An open alley and who is in it. */
    public record Alley(UUID id, Set<UUID> people) {}

    /**
     * One with friends goes first, then the fullest. Never a full one, and never one with somebody
     * from {@code blocked}.
     */
    public Optional<UUID> choose(
            Collection<Alley> open, Collection<UUID> friends, Collection<UUID> blocked) {
        return open.stream()
                .filter(alley -> alley.people().size() < people)
                .filter(alley -> Collections.disjoint(alley.people(), blocked))
                .min(
                        Comparator.comparing((Alley alley) ->
                                        Collections.disjoint(alley.people(), friends))
                                .thenComparing(alley -> -alley.people().size())
                                .thenComparing(Alley::id))
                .map(Alley::id);
    }
}
