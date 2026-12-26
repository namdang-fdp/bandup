package com.bandup.modules.content.generation.policy;

import com.bandup.modules.content.catalog.dto.request.SaveTestRequest.Question;
import com.bandup.modules.content.catalog.dto.request.SaveTestRequest.Section;
import com.bandup.modules.content.catalog.enumType.QuestionType.Shape;
import com.bandup.modules.content.importing.entity.ImportMark;
import com.bandup.modules.content.importing.enumType.ImportMarkCode;

import lombok.AccessLevel;
import lombok.NoArgsConstructor;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Compares the key with a second solution by somebody who did not see it. It changes nothing: the
 * same model may be wrong twice, so a person decides.
 */
@NoArgsConstructor(access = AccessLevel.PRIVATE)
public class SolutionPolicy {
    /**
     * @param others options that are right too
     * @param quote what proves the answer, null when it is not in the text
     */
    public record Solution(int number, List<String> answers, List<String> others, String quote) {}

    private static final String NOT_GIVEN = "NOT_GIVEN";
    private static final int MAX_QUOTE = 200;

    public static List<ImportMark> check(Section section, List<Solution> solutions) {
        Map<Integer, Solution> found =
                solutions.stream()
                        .collect(
                                Collectors.toMap(
                                        Solution::number, Function.identity(), (a, b) -> a));
        List<ImportMark> marks = new ArrayList<>();
        for (int g = 0; g < section.groups().size(); g++) {
            var group = section.groups().get(g);
            var shape = group.questionType().getShape();
            if (shape == Shape.OPEN) continue;
            for (var question : group.questions()) {
                var place = new Place(section.partCode(), g, question.number(), marks);
                var solution = found.get(question.number());
                if (solution == null || solution.answers().isEmpty())
                    place.mark(ImportMarkCode.UNSOLVED, null);
                else check(question, shape, solution, place);
            }
        }
        return List.copyOf(marks);
    }

    private static void check(Question question, Shape shape, Solution solution, Place place) {
        if (!same(question, shape, solution))
            place.mark(ImportMarkCode.SOLVED_DIFFERENTLY, String.join(", ", solution.answers()));
        else if (solution.quote() == null && !question.answers().contains(NOT_GIVEN))
            place.mark(ImportMarkCode.NO_EVIDENCE, null);
        var others =
                solution.others().stream().filter(o -> !question.answers().contains(o)).toList();
        if (shape != Shape.TEXT && !others.isEmpty())
            place.mark(ImportMarkCode.SEVERAL_ANSWERS, String.join(", ", others));
    }

    private static boolean same(Question question, Shape shape, Solution solution) {
        if (shape != Shape.TEXT)
            return new HashSet<>(question.answers()).equals(new HashSet<>(solution.answers()));
        // Any accepted spelling will do.
        var accepted = question.answers().stream().map(SolutionPolicy::plain).toList();
        return solution.answers().stream().map(SolutionPolicy::plain).anyMatch(accepted::contains);
    }

    private static String plain(String text) {
        return text.strip().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
    }

    private record Place(String partCode, int group, int question, List<ImportMark> marks) {
        void mark(ImportMarkCode code, String text) {
            String quote =
                    text == null || text.length() <= MAX_QUOTE
                            ? text
                            : text.substring(0, MAX_QUOTE);
            marks.add(new ImportMark(code, partCode, group, question, quote));
        }
    }
}
