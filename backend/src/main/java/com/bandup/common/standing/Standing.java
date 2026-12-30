package com.bandup.common.standing;

/**
 * What a learner has reached, for showing next to their name.
 *
 * @param streak days in a row, as on their own page
 * @param division BRONZE, SILVER or GOLD; null for who does not take part in the league
 */
public record Standing(int streak, String division) {}
