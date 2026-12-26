package com.bandup.modules.content.generation.service.impl;

import com.bandup.infrastructure.ai.AiServiceAdapter;
import com.bandup.modules.content.catalog.dto.request.SaveTestRequest;
import com.bandup.modules.content.catalog.dto.request.SaveTestRequest.Section;
import com.bandup.modules.content.catalog.enumType.ExamCode;
import com.bandup.modules.content.catalog.enumType.QuestionType;
import com.bandup.modules.content.catalog.enumType.QuestionType.Shape;
import com.bandup.modules.content.generation.policy.SolutionPolicy;
import com.bandup.modules.content.generation.service.PartSolvingService;
import com.bandup.modules.content.importing.entity.ImportMark;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;

import tools.jackson.databind.ObjectMapper;

import java.time.Duration;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class PartSolvingServiceImpl implements PartSolvingService {
    /** A little more than the deadline of ai-service. */
    private static final Duration TIMEOUT = Duration.ofSeconds(215);

    record SolveInput(ExamCode examCode, String part, String passage, List<OpenGroup> groups) {}

    /** Without a place for answers and explanations. */
    record OpenGroup(
            QuestionType questionType,
            String instructions,
            String text,
            List<SaveTestRequest.Option> options,
            List<OpenQuestion> questions) {}

    record OpenQuestion(int number, String text, List<SaveTestRequest.Option> options) {}

    record Solutions(List<SolutionPolicy.Solution> solutions) {}

    AiServiceAdapter ai;
    ObjectMapper mapper;

    @Override
    public boolean hasKey(Section section) {
        return section.groups().stream()
                .anyMatch(group -> group.questionType().getShape() != Shape.OPEN);
    }

    @Override
    public String text(Section section) {
        var content = section.content();
        if (!section.partCode().startsWith("LISTENING"))
            return content == null ? "" : Objects.toString(content.passage(), "");
        // One script for the whole part, or one for each recording.
        return Stream.concat(
                        Stream.of(
                                content == null ? "" : Objects.toString(content.transcript(), "")),
                        section.groups().stream()
                                .map(SaveTestRequest.Group::content)
                                .filter(Objects::nonNull)
                                .map(group -> Objects.toString(group.transcript(), "")))
                .filter(text -> !text.isBlank())
                .collect(Collectors.joining("\n\n"));
    }

    @Override
    public int size(ExamCode examCode, Section section) {
        return mapper.writeValueAsBytes(input(examCode, section)).length;
    }

    @Override
    public List<ImportMark> solve(
            String path, UUID requestId, UUID userId, ExamCode examCode, Section section) {
        var found =
                ai.postOrWait(
                                "/internal/v1/" + path,
                                requestId,
                                userId,
                                input(examCode, section),
                                Solutions.class,
                                TIMEOUT)
                        .result();
        return SolutionPolicy.check(section, found.solutions());
    }

    private SolveInput input(ExamCode examCode, Section section) {
        return new SolveInput(
                examCode,
                section.partCode(),
                text(section),
                section.groups().stream().map(PartSolvingServiceImpl::open).toList());
    }

    private static OpenGroup open(SaveTestRequest.Group group) {
        var content = group.content();
        return new OpenGroup(
                group.questionType(),
                group.instructions(),
                content == null ? null : content.text(),
                content == null ? List.of() : orEmpty(content.options()),
                group.questions().stream()
                        .map(question ->
                                new OpenQuestion(
                                        question.number(),
                                        Objects.toString(question.prompt().text(), ""),
                                        orEmpty(question.prompt().options())))
                        .toList());
    }

    private static <T> List<T> orEmpty(List<T> list) {
        return list == null ? List.of() : list;
    }
}
