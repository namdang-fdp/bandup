package com.bandup.modules.content.generation.policy;

import com.bandup.modules.content.catalog.dto.request.SaveTestRequest.Group;
import com.bandup.modules.content.catalog.enumType.QuestionType.Shape;
import com.bandup.modules.content.generation.entity.GeneratedPart;

import lombok.AccessLevel;
import lombok.NoArgsConstructor;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

/**
 * Cuts the script of a listening part into what one voice reads in one go. The limits are those of
 * ai-service/src/bandup_ai/speaking.py: a learner who practises speaking waits for a whole piece.
 */
@NoArgsConstructor(access = AccessLevel.PRIVATE)
public class ScriptPolicy {
    /** {@code text} is exactly what the voice reads, and so what the transcript says. */
    public record Piece(String speaker, String text, int pauseMs) {}

    private static final int MAX_PIECE = 200;
    private static final int MAX_PIECES = 200;

    /** ai-service counts with as many for the highest price of a part. */
    private static final int MAX_CHARACTERS = 12_000;

    private static final String NARRATOR = "NARRATOR";

    /** Between two pieces of one turn. */
    private static final int BREATH = 300;

    private static final int NEXT_TURN = 600;
    private static final int AFTER_NARRATOR = 1000;
    private static final int NEXT_GROUP = 3000;

    private static final Pattern SPACE = Pattern.compile("[\\s\\p{Z}\\p{Cc}]+");
    private static final Pattern WORD = Pattern.compile("[\\p{L}\\p{N}]");
    private static final Pattern SENTENCE_END = Pattern.compile("[.!?…][\"'”’)]* ");

    /** Codes of what is wrong, for the next version. Empty for parts without a script. */
    public static List<String> problems(GeneratedPart part, boolean everyGroup) {
        var scripts = part.scripts();
        if (scripts.stream().allMatch(List::isEmpty)) return List.of();
        boolean missing =
                scripts.size() != part.section().groups().size()
                        || scripts.getFirst().isEmpty()
                        || everyGroup && scripts.stream().anyMatch(List::isEmpty);
        if (missing) return List.of("SCRIPT_MISSING");
        var pieces = pieces(part);
        int characters = pieces.stream().mapToInt(piece -> piece.text().length()).sum();
        return pieces.size() > MAX_PIECES || characters > MAX_CHARACTERS
                ? List.of("SCRIPT_TOO_LONG")
                : List.of();
    }

    /** Empty for parts without a script. */
    public static List<Piece> pieces(GeneratedPart part) {
        var groups = part.section().groups();
        var scripts = part.scripts();
        List<Piece> pieces = new ArrayList<>();
        for (int i = 0; i < scripts.size(); i++) {
            if (scripts.get(i).isEmpty()) continue;
            // Groups without a script of their own belong to the recording before them.
            int end = i + 1;
            while (end < scripts.size() && scripts.get(end).isEmpty()) end++;
            pieces.add(new Piece(NARRATOR, questions(groups.subList(i, end)), AFTER_NARRATOR));
            for (var turn : scripts.get(i)) {
                var texts = cut(SPACE.matcher(turn.text()).replaceAll(" ").strip());
                for (int n = 0; n < texts.size(); n++)
                    pieces.add(
                            new Piece(
                                    turn.speaker(),
                                    texts.get(n),
                                    n + 1 < texts.size() ? BREATH : NEXT_TURN));
            }
            var last = pieces.removeLast();
            pieces.add(new Piece(last.speaker(), last.text(), NEXT_GROUP));
        }
        return pieces;
    }

    /** One line for each turn. */
    public static String transcript(List<Piece> pieces) {
        var text = new StringBuilder();
        for (var piece : pieces)
            text.append(piece.text()).append(piece.pauseMs() == BREATH ? ' ' : '\n');
        return text.toString().strip();
    }

    private static String questions(List<Group> groups) {
        int first = groups.getFirst().questions().getFirst().number();
        var group = groups.getLast();
        var question = group.questions().getLast();
        // Choosing two answers takes two numbers.
        int more =
                group.questionType().getShape() == Shape.MANY
                        ? Math.max(0, question.answers().size() - 1)
                        : 0;
        int last = question.number() + more;
        return first == last
                ? "Question " + first + "."
                : "Questions " + first + " to " + last + ".";
    }

    /** At the end of a sentence if there is one, or between two words. */
    private static List<String> cut(String text) {
        List<String> parts = new ArrayList<>();
        while (text.length() > MAX_PIECE) {
            // One more, as the space after the last word is not read.
            String start = text.substring(0, MAX_PIECE + 1);
            int at = 0;
            var end = SENTENCE_END.matcher(start);
            while (end.find()) at = end.end();
            if (at == 0) at = start.lastIndexOf(' ') + 1;
            if (at == 0) at = MAX_PIECE;
            parts.add(text.substring(0, at).strip());
            text = text.substring(at).strip();
        }
        parts.add(text);
        // A voice has nothing to say for a lone dash.
        parts.removeIf(part -> !WORD.matcher(part).find());
        return parts;
    }
}
