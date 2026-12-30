package com.bandup.modules.practice.attempt.service.impl;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.modules.practice.attempt.dto.request.SaveMarksRequest;
import com.bandup.modules.practice.attempt.dto.response.SectionMarksResponse;
import com.bandup.modules.practice.attempt.entity.Answer;
import com.bandup.modules.practice.attempt.entity.AttemptSection;
import com.bandup.modules.practice.attempt.entity.MarkContent;
import com.bandup.modules.practice.attempt.entity.SectionMarks;
import com.bandup.modules.practice.attempt.enumType.AttemptMode;
import com.bandup.modules.practice.attempt.exception.AttemptError;
import com.bandup.modules.practice.attempt.mapper.MarksMapper;
import com.bandup.modules.practice.attempt.repository.AttemptRepository;
import com.bandup.modules.practice.attempt.repository.SectionMarksRepository;
import com.bandup.modules.practice.attempt.service.AttemptService;
import com.bandup.modules.practice.attempt.service.MarksService;
import com.bandup.modules.practice.enumType.Skill;
import com.bandup.modules.practice.mockexam.service.MockExamService;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class MarksServiceImpl implements MarksService {
    AttemptRepository attempts;
    SectionMarksRepository marks;
    AttemptService practice;
    MockExamService exams;
    MarksMapper mapper;

    @Override
    @Transactional(readOnly = true)
    public List<SectionMarksResponse> list(UUID actorId, UUID attemptId) {
        var sections = practice.readable(actorId, attemptId).getSections();
        var saved =
                marks
                        .findByAttemptSectionIdIn(
                                sections.stream().map(AttemptSection::getId).toList())
                        .stream()
                        .collect(
                                Collectors.toMap(
                                        SectionMarks::getAttemptSectionId, Function.identity()));
        return sections.stream()
                .map(section -> {
                    var own = saved.get(section.getId());
                    return own == null
                            ? mapper.toResponse(section.getSectionId(), 0, MarkContent.EMPTY)
                            : toResponse(section, own);
                })
                .toList();
    }

    @Override
    @Transactional
    public SectionMarksResponse save(
            UUID actorId, UUID attemptId, UUID sectionId, SaveMarksRequest request) {
        var section = open(actorId, attemptId, sectionId, request);
        check(section, request);
        var own =
                marks.findByAttemptSectionId(section.getId())
                        .orElseGet(() -> new SectionMarks(section.getId()));
        if (own.getRevision() != request.revision())
            throw new ApiException(AttemptError.MARKS_CHANGED, toResponse(section, own));
        own.replace(mapper.toContent(request));
        return toResponse(section, marks.save(own));
    }

    /** The part, behind the lock of its attempt. */
    private AttemptSection open(
            UUID actorId, UUID attemptId, UUID sectionId, SaveMarksRequest request) {
        // Only the mode, which never changes: the rest has to be read behind the lock.
        var mode =
                attempts.findMode(attemptId, actorId)
                        .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
        if (mode == AttemptMode.MOCK_EXAM) {
            // Words are for learning, and an exam is not the time.
            if (!request.words().isEmpty())
                throw new ApiException(CommonError.INVALID_REQUEST, null);
            return exams.openSection(actorId, attemptId, sectionId);
        }
        return practice.lockOpen(actorId, attemptId).getSections().stream()
                .filter(section -> section.getSectionId().equals(sectionId))
                .findAny()
                .orElseThrow(() -> new ApiException(CommonError.NOT_FOUND, null));
    }

    private static void check(AttemptSection section, SaveMarksRequest request) {
        var questions =
                section.getAnswers().stream()
                        .map(Answer::getQuestionId)
                        .collect(Collectors.toSet());
        if (!takesMarks(section.getSkill(), request)
                || !questions.containsAll(request.struck().keySet())
                || request.highlights().stream().anyMatch(one -> one.start() >= one.end()))
            throw new ApiException(CommonError.INVALID_REQUEST, null);
    }

    /** A writing task has no options to rule out, and its words are not for a deck. */
    private static boolean takesMarks(Skill skill, SaveMarksRequest request) {
        return skill == Skill.READING
                || skill == Skill.WRITING
                        && request.struck().isEmpty()
                        && request.words().isEmpty();
    }

    private SectionMarksResponse toResponse(AttemptSection section, SectionMarks own) {
        return mapper.toResponse(section.getSectionId(), own.getRevision(), own.getContent());
    }
}
