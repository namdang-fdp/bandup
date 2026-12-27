package com.bandup.modules.content.api.dto;

import com.bandup.modules.content.catalog.enumType.MediaKind;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * A paper whose recordings stand apart, because an exam plays each of them once.
 *
 * @param paper without any recording
 * @param recordings in the order they are heard
 */
public record ExamPaper(TestPaper paper, List<Recording> recordings) {
    /**
     * @param url signed; works for one hour
     */
    public record Recording(UUID mediaId, UUID sectionId, String url) {}

    public static ExamPaper of(TestPaper paper) {
        List<Recording> recordings = new ArrayList<>();
        var sections =
                paper.sections().stream()
                        .map(section ->
                                new TestPaper.Section(
                                        section.id(),
                                        section.skill(),
                                        section.partCode(),
                                        section.title(),
                                        section.instructions(),
                                        section.durationSeconds(),
                                        section.passage(),
                                        silent(section.id(), section.media(), recordings),
                                        section.groups().stream()
                                                .map(group ->
                                                        silent(section.id(), group, recordings))
                                                .toList()))
                        .toList();
        var silent =
                new TestPaper(
                        paper.id(),
                        paper.examCode(),
                        paper.kind(),
                        paper.title(),
                        paper.description(),
                        paper.durationSeconds(),
                        paper.aiGenerated(),
                        sections);
        return new ExamPaper(silent, List.copyOf(recordings));
    }

    private static TestPaper.Group silent(
            UUID section, TestPaper.Group group, List<Recording> recordings) {
        return new TestPaper.Group(
                group.id(),
                group.questionType(),
                group.instructions(),
                group.text(),
                group.options(),
                silent(section, group.media(), recordings),
                group.questions().stream()
                        .map(question ->
                                new TestPaper.Question(
                                        question.id(),
                                        question.number(),
                                        question.points(),
                                        question.text(),
                                        question.options(),
                                        silent(section, question.media(), recordings)))
                        .toList());
    }

    /** Moves the recordings from the media to the list. */
    private static List<TestPaper.Media> silent(
            UUID section, List<TestPaper.Media> media, List<Recording> recordings) {
        media.stream()
                .filter(file -> file.kind() == MediaKind.AUDIO)
                .forEach(file -> recordings.add(new Recording(file.id(), section, file.url())));
        return media.stream().filter(file -> file.kind() != MediaKind.AUDIO).toList();
    }
}
