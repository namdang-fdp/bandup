package com.bandup.modules.practice.speaking.policy;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;
import java.util.Map;

/**
 * The numbers of docs/superpowers/specs/2026-12-29-speaking-queue-design.md.
 *
 * @param rooms how many rooms ai-service opens at once. It reads the same variable
 * @param tick how often places are given away
 * @param called how long a place is kept
 * @param absent how long somebody without a connection keeps their turn
 * @param rest how long to wait after a room that was busy after all
 * @param examSoon a mock exam that ends within this time goes first
 * @param session how long a session usually lasts
 * @param trial how long a trial lasts
 * @param pass what a fast pass is worth
 * @param headStart what each plan is worth. Plans that are missing have none
 */
@ConfigurationProperties("bandup.speaking.queue")
public record SpeakingQueuePolicy(
        int rooms,
        Duration tick,
        Duration called,
        Duration absent,
        Duration rest,
        Duration examSoon,
        Duration session,
        Duration trial,
        Duration pass,
        Map<String, Duration> headStart) {
    /** How long others can see that somebody came out of the room. */
    public static final Duration JUST_DONE = Duration.ofMinutes(10);

    /** Called this often without an answer, a learner is out. */
    public static final int MISSES = 2;

    /** Found the room busy this often, a session ends. */
    public static final int BUSY = 3;

    public int headStartOf(String plan, boolean withPass) {
        var ofPlan = plan == null ? null : headStart.get(plan);
        return (int)
                (ofPlan == null ? Duration.ZERO : ofPlan)
                        .plus(withPass ? pass : Duration.ZERO)
                        .toSeconds();
    }
}
