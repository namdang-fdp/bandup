package com.bandup.modules.engagement.dto.response;

import com.bandup.modules.engagement.enumType.Badge;
import com.bandup.modules.engagement.enumType.BadgeKind;

import java.time.LocalDate;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

public record AchievementsResponse(
        int xpToday,
        @Schema(description = "This week, Monday to Sunday") int xpThisWeek,
        int xpTotal,
        XpRules rules,
        Records records,
        @Schema(description = "Every badge there is, lowest first within its kind")
                List<BadgeProgress> badges,
        @Schema(
                        types = {"object", "null"},
                        description =
                                "The closest that gives one more free speaking session. Null for those who cannot earn one now")
                SpeakingGoal nextSpeaking) {
    @Schema(description = "What studying is worth. A card, sentence or test counts once a day")
    public record XpRules(
            int dayMax,
            @Schema(description = "The most a minute of studying can give") int minuteMax,
            int word,
            int sentence,
            int question,
            int essay) {}

    /** The first of equals. */
    @Schema(name = "PersonalBests", description = "The learner's own best. Null until there is one")
    public record Records(
            @Schema(types = {"object", "null"}) Best dayXp,
            @Schema(
                            types = {"object", "null"},
                            description = "The date is the Monday")
                    Best weekXp,
            @Schema(types = {"object", "null"}) Best dayMinutes,
            @Schema(
                            types = {"integer", "null"},
                            description = "Days")
                    Integer streak) {}

    @Schema(name = "PersonalBest")
    public record Best(int value, LocalDate date) {}

    public record BadgeProgress(
            Badge code,
            BadgeKind kind,
            int target,
            @Schema(description = "At most the target") int progress,
            @Schema(
                            types = {"string", "null"},
                            format = "date",
                            description = "Null until earned; never taken back")
                    LocalDate earnedOn,
            @Schema(description = "Gives a free speaking session on the free plan")
                    boolean speaking) {}

    @Schema(description = "Days in a row, tests or XP")
    public record SpeakingGoal(BadgeKind kind, int progress, int target) {}
}
