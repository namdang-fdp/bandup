package com.bandup.modules.vocabulary.mapper;

import com.bandup.modules.vocabulary.dto.response.IdeaOverviewResponse;
import com.bandup.modules.vocabulary.dto.response.IdeaResponse;
import com.bandup.modules.vocabulary.dto.response.ManagedIdeaQuestionResponse;
import com.bandup.modules.vocabulary.dto.response.MissingTermResponse;
import com.bandup.modules.vocabulary.entity.IdeaExercise;
import com.bandup.modules.vocabulary.entity.IdeaLatest;
import com.bandup.modules.vocabulary.entity.IdeaQuestion;
import com.bandup.modules.vocabulary.entity.MissingTerm;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

import java.util.List;

@Mapper(componentModel = "spring")
public interface IdeaMapper {
    @Mapping(target = "upgradeLevel", source = "exercise.targetLevel.next")
    @Mapping(target = "answer", source = "exercise.answerText")
    IdeaResponse toResponse(IdeaExercise exercise, List<String> reused);

    @Mapping(target = "id", source = "question.id")
    IdeaOverviewResponse.Question toQuestion(IdeaQuestion question, IdeaLatest latest);

    ManagedIdeaQuestionResponse toManaged(IdeaQuestion question);

    @Mapping(target = "exerciseId", source = "exercise.id")
    @Mapping(target = "deckId", source = "item.deck.id")
    MissingTermResponse toResponse(MissingTerm term);
}
