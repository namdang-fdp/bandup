package com.bandup.modules.content.catalog.mapper;

import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.modules.content.catalog.dto.request.SaveTestRequest;
import com.bandup.modules.content.catalog.dto.response.TestDraftResponse;
import com.bandup.modules.content.catalog.dto.response.UploadResponse;
import com.bandup.modules.content.catalog.entity.AnswerKey;
import com.bandup.modules.content.catalog.entity.ExamTest;
import com.bandup.modules.content.catalog.entity.MediaAsset;
import com.bandup.modules.content.catalog.entity.Question;
import com.bandup.modules.content.catalog.entity.QuestionGroup;
import com.bandup.modules.content.catalog.entity.TestSection;
import com.bandup.modules.content.catalog.policy.ExamPolicy.Problem;

import org.mapstruct.Context;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.Named;
import org.mapstruct.NullValueMappingStrategy;

import java.util.List;
import java.util.function.UnaryOperator;

/** {@code sign} turns an object key into a URL. Absent contents and lists become empty ones. */
@Mapper(
        componentModel = "spring",
        nullValueMappingStrategy = NullValueMappingStrategy.RETURN_DEFAULT)
public interface TestMapper {
    UploadResponse toResponse(ObjectStorage.Upload upload);

    TestDraftResponse toDraft(
            ExamTest test, List<Problem> problems, @Context UnaryOperator<String> sign);

    @Mapping(target = "answers", source = "answerKey")
    TestDraftResponse.Question toDraft(Question question, @Context UnaryOperator<String> sign);

    @Mapping(target = "url", source = "objectKey", qualifiedByName = "sign")
    TestDraftResponse.Media toDraft(MediaAsset asset, @Context UnaryOperator<String> sign);

    @Mapping(target = "status", ignore = true)
    @Mapping(target = "derivedFromTestId", ignore = true)
    @Mapping(target = "createdBy", ignore = true)
    @Mapping(target = "publishedAt", ignore = true)
    @Mapping(target = "sections", ignore = true)
    void update(@MappingTarget ExamTest test, SaveTestRequest request);

    @Mapping(target = "skill", ignore = true)
    @Mapping(target = "media", ignore = true)
    @Mapping(target = "groups", ignore = true)
    TestSection toEntity(SaveTestRequest.Section section);

    @Mapping(target = "media", ignore = true)
    @Mapping(target = "questions", ignore = true)
    QuestionGroup toEntity(SaveTestRequest.Group group);

    @Mapping(target = "answerKey", source = "answers")
    @Mapping(target = "points", ignore = true)
    @Mapping(target = "media", ignore = true)
    Question toEntity(SaveTestRequest.Question question);

    default AnswerKey toEntity(List<String> answers) {
        return answers.isEmpty() ? null : new AnswerKey(answers);
    }

    default List<String> toAnswers(AnswerKey key) {
        return key == null ? List.of() : key.answers();
    }

    @Named("sign")
    default String sign(String objectKey, @Context UnaryOperator<String> sign) {
        return sign.apply(objectKey);
    }
}
