package com.bandup.modules.practice.attempt.mapper;

import com.bandup.modules.practice.attempt.dto.response.AttemptResponse;
import com.bandup.modules.practice.attempt.entity.Answer;
import com.bandup.modules.practice.attempt.entity.Attempt;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

import java.util.List;

@Mapper(componentModel = "spring")
public interface AttemptMapper {
    AttemptResponse toResponse(Attempt attempt);

    @Mapping(target = "choices", source = "answer")
    @Mapping(target = "text", source = "response.text")
    AttemptResponse.Answer toResponse(Answer answer);

    default List<String> choices(Answer answer) {
        return answer.getResponse() == null ? List.of() : answer.getResponse().choices();
    }
}
