package com.bandup.modules.content.catalog.mapper;

import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.modules.content.api.dto.TestKey;
import com.bandup.modules.content.api.dto.TestOutline;
import com.bandup.modules.content.api.dto.TestPaper;
import com.bandup.modules.content.catalog.dto.request.SaveTestRequest;
import com.bandup.modules.content.catalog.dto.response.LastReviewResponse;
import com.bandup.modules.content.catalog.dto.response.ManagedTestResponse;
import com.bandup.modules.content.catalog.dto.response.PreviousTestResponse;
import com.bandup.modules.content.catalog.dto.response.TestDraftResponse;
import com.bandup.modules.content.catalog.dto.response.TestOverviewResponse;
import com.bandup.modules.content.catalog.dto.response.TestSampleResponse;
import com.bandup.modules.content.catalog.dto.response.TestSummaryResponse;
import com.bandup.modules.content.catalog.dto.response.UploadResponse;
import com.bandup.modules.content.catalog.entity.AnswerKey;
import com.bandup.modules.content.catalog.entity.ExamTest;
import com.bandup.modules.content.catalog.entity.GroupContent;
import com.bandup.modules.content.catalog.entity.MediaAsset;
import com.bandup.modules.content.catalog.entity.Option;
import com.bandup.modules.content.catalog.entity.Question;
import com.bandup.modules.content.catalog.entity.QuestionGroup;
import com.bandup.modules.content.catalog.entity.QuestionPrompt;
import com.bandup.modules.content.catalog.entity.TestContent;
import com.bandup.modules.content.catalog.entity.TestSection;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestStatus;
import com.bandup.modules.content.catalog.policy.ExamPolicy;
import com.bandup.modules.content.catalog.policy.ExamPolicy.Problem;
import com.bandup.modules.content.review.entity.TestReview;

import org.mapstruct.Context;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.Named;
import org.mapstruct.NullValueMappingStrategy;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.function.UnaryOperator;

/** {@code sign} turns an object key into a URL. Absent contents and lists become empty ones. */
@Mapper(
        componentModel = "spring",
        imports = TestStatus.class,
        nullValueMappingStrategy = NullValueMappingStrategy.RETURN_DEFAULT)
public interface TestMapper {
    UploadResponse toResponse(ObjectStorage.Upload upload);

    TestDraftResponse toDraft(
            ExamTest test,
            String createdByName,
            List<Problem> problems,
            @Context UnaryOperator<String> sign);

    @Mapping(target = "answers", source = "answerKey")
    TestDraftResponse.Question toDraft(Question question, @Context UnaryOperator<String> sign);

    @Mapping(target = "url", source = "objectKey", qualifiedByName = "sign")
    TestDraftResponse.Media toDraft(MediaAsset asset, @Context UnaryOperator<String> sign);

    TestContent toContent(ExamTest test);

    PreviousTestResponse.Version toVersion(
            TestContent content, Instant at, @Context UnaryOperator<String> sign);

    @Mapping(target = "answers", source = "answerKey")
    TestDraftResponse.Question toVersion(
            TestContent.Item question, @Context UnaryOperator<String> sign);

    @Mapping(target = "url", source = "objectKey", qualifiedByName = "sign")
    TestDraftResponse.Media toVersion(TestContent.Media asset, @Context UnaryOperator<String> sign);

    @Mapping(target = "createdAt", source = "test.createdAt")
    ManagedTestResponse toManaged(
            ExamTest test,
            List<Skill> skills,
            String createdByName,
            LastReviewResponse lastReview,
            String coverUrl);

    LastReviewResponse toLastReview(TestReview review);

    TestSummaryResponse toSummary(ExamTest test, List<Skill> skills, String coverUrl);

    TestSampleResponse toSample(ExamTest test);

    TestOverviewResponse toOverview(ExamTest test, List<Skill> skills, String coverUrl);

    @Mapping(target = "questionCount", source = "section")
    TestOverviewResponse.Section toOverview(TestSection section);

    default int questionCount(TestSection section) {
        return ExamPolicy.questionCount(section);
    }

    @Mapping(target = "sections", source = "chosen")
    TestPaper toPaper(ExamTest test, List<TestSection> chosen, @Context UnaryOperator<String> sign);

    @Mapping(target = "passage", source = "content.passage")
    @Mapping(target = "media", source = "paperMedia")
    TestPaper.Section toPaper(TestSection section, @Context UnaryOperator<String> sign);

    @Mapping(target = "text", source = "content.text")
    @Mapping(target = "options", source = "content")
    TestPaper.Group toPaper(QuestionGroup group, @Context UnaryOperator<String> sign);

    @Mapping(target = "text", source = "prompt.text")
    @Mapping(target = "options", source = "prompt")
    TestPaper.Question toPaper(Question question, @Context UnaryOperator<String> sign);

    @Mapping(target = "url", source = "objectKey", qualifiedByName = "sign")
    TestPaper.Media toPaper(MediaAsset asset, @Context UnaryOperator<String> sign);

    List<TestPaper.Option> toPaper(List<Option> options);

    default List<TestPaper.Option> options(GroupContent content) {
        return content == null ? List.of() : toPaper(content.options());
    }

    default List<TestPaper.Option> options(QuestionPrompt prompt) {
        return toPaper(prompt.options());
    }

    @Mapping(target = "open", expression = "java(test.getStatus() == TestStatus.PUBLISHED)")
    TestOutline toOutline(ExamTest test);

    @Mapping(target = "questionIds", source = "groups")
    TestOutline.Section toOutline(TestSection section);

    default List<UUID> questionIds(List<QuestionGroup> groups) {
        return groups.stream()
                .flatMap(group -> group.getQuestions().stream())
                .map(Question::getId)
                .toList();
    }

    TestKey toKey(ExamTest test);

    @Mapping(target = "passage", source = "content.passage")
    @Mapping(target = "transcript", source = "content.transcript")
    TestKey.Section toKey(TestSection section);

    @Mapping(target = "transcript", source = "content.transcript")
    TestKey.Group toKey(QuestionGroup group);

    @Mapping(target = "shape", source = "group.questionType.shape")
    @Mapping(target = "answers", source = "answerKey")
    @Mapping(target = "explanationVi", source = "explanation.vi")
    @Mapping(target = "explanationEn", source = "explanation.en")
    TestKey.Question toKey(Question question);

    /** As somebody would send it again. Files keep their ids. */
    SaveTestRequest toRequest(ExamTest test);

    @Mapping(target = "answers", source = "answerKey")
    SaveTestRequest.Question toRequest(Question question);

    @Mapping(target = "uploadKey", ignore = true)
    SaveTestRequest.Media toRequest(MediaAsset asset);

    @Mapping(target = "status", ignore = true)
    @Mapping(target = "derivedFromTestId", ignore = true)
    @Mapping(target = "createdBy", ignore = true)
    @Mapping(target = "publishedAt", ignore = true)
    @Mapping(target = "editVersion", ignore = true)
    @Mapping(target = "sections", ignore = true)
    void update(@MappingTarget ExamTest test, SaveTestRequest request);

    @Mapping(target = "skill", ignore = true)
    @Mapping(target = "topic", ignore = true)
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
