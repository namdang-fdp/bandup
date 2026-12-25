package com.bandup.modules.engagement.mapper;

import com.bandup.modules.engagement.dto.response.LeagueResponse.Row;
import com.bandup.modules.engagement.enumType.Division;
import com.bandup.modules.engagement.enumType.LeagueOutcome;
import com.bandup.modules.identity.api.dto.LearnerCard;

import org.mapstruct.Mapper;

@Mapper(componentModel = "spring")
public interface LeagueMapper {
    Row toRow(
            LearnerCard card,
            boolean me,
            int rank,
            int xp,
            Division division,
            LeagueOutcome outcome);
}
