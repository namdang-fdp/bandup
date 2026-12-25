package com.bandup.modules.engagement.dto.response;

import com.bandup.modules.engagement.enumType.Division;
import com.bandup.modules.engagement.enumType.LeagueOutcome;
import com.bandup.modules.engagement.enumType.LeagueState;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record LeagueResponse(
        LeagueState state,
        @Schema(
                        types = {"string", "null"},
                        description = "Null until the learner took part once, and while hidden")
                Division division,
        @Schema(
                        types = {"integer", "null"},
                        description = "How many more learners are needed; only while WAITING")
                Integer missing,
        @Schema(description = "The end of the week. Results come a few hours later") Instant endsAt,
        @Schema(description = "The week is over, but late answers still count") boolean settling,
        @Schema(description = "The learner's group, best first; empty unless OPEN") List<Row> board,
        @Schema(
                        types = {"object", "null"},
                        description = "The week before; null without a result")
                LastWeek lastWeek,
        @Schema(description = "The learner and their visible friends, best first; empty if HIDDEN")
                List<Row> friends) {
    @Schema(name = "LeagueRow", description = "Learners who blocked each other are left out")
    public record Row(
            UUID id,
            String displayName,
            String handle,
            @Schema(
                            types = {"string", "null"},
                            description = "Works for five minutes; null without a picture")
                    String avatarUrl,
            boolean me,
            @Schema(description = "Equal XP is an equal rank") int rank,
            @Schema(description = "This week") int xp,
            @Schema(
                            types = {"string", "null"},
                            description = "Null among friends")
                    Division division,
            @Schema(
                            types = {"string", "null"},
                            description =
                                    "What would happen if the week ended now; null among friends")
                    LeagueOutcome outcome) {}

    @Schema(name = "LeagueLastWeek")
    public record LastWeek(int rank, int xp, LeagueOutcome outcome) {}
}
