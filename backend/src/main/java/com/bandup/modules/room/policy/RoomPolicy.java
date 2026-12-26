package com.bandup.modules.room.policy;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;

/**
 * The numbers of docs/superpowers/specs/2026-12-26-band-28-study-room-design.md.
 *
 * @param enabled without it every room API refuses and the web hides the menu
 * @param hosted how many open rooms one learner may run
 * @param joined how many rooms one learner may be in
 * @param seatKept how long a member of a full public room may stay away before losing the seat
 * @param idle after how long without anybody a room closes
 * @param inviteLasts how long an invitation opens the door
 * @param messagesKept after how long chat messages are deleted
 * @param sweep how often forgotten sessions and clocks are looked for
 */
@ConfigurationProperties("bandup.room")
public record RoomPolicy(
        boolean enabled,
        int hosted,
        int joined,
        Duration seatKept,
        Duration idle,
        Duration inviteLasts,
        Duration messagesKept,
        Duration sweep) {}
