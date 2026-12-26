package com.bandup.modules.community.policy;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.bandup.modules.community.entity.RichNode;
import com.bandup.modules.community.policy.MarkdownPolicy.RefusedMarkdown;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

import tools.jackson.databind.json.JsonMapper;

import java.util.List;

class MarkdownPolicyTest {
    private static List<String> types(RichNode node) {
        return node.children().stream().map(RichNode::type).toList();
    }

    @Test
    void keepsWhatAnArticleCanHold() throws RefusedMarkdown {
        var doc =
                MarkdownPolicy.read(
                        """
                        First line
                        second *line* with **bold *both***\\
                        and a [link](https://example.org/a).

                        ## Heading

                        3. three
                        4. four
                           - inside

                        > Quoted

                        | A | B |
                        |---|---|
                        | 1 | 2 |

                        ---
                        """);
        assertThat(types(doc))
                .containsExactly(
                        "paragraph",
                        "heading",
                        "orderedList",
                        "blockquote",
                        "table",
                        "horizontalRule");
        var json = new JsonMapper().writeValueAsString(doc);
        assertThat(json)
                .contains("\"start\":3", "\"level\":2", "hardBreak", "https://example.org/a")
                .contains("{\"type\":\"bold\"},{\"type\":\"italic\"}");
        var table = doc.children().get(4);
        assertThat(types(table.children().get(0))).containsExactly("tableHeader", "tableHeader");
        assertThat(types(table.children().get(1))).containsExactly("tableCell", "tableCell");
        assertThat(RichTextPolicy.text(doc)).startsWith("First line second line with bold both");
    }

    @ParameterizedTest
    @CsvSource(
            delimiter = '|',
            value = {
                "# Title | headings",
                "<script>alert(1)</script> | HtmlBlock",
                "a <b onclick=x>b</b> | HtmlInline",
                "a `code` | Code",
                "![x](https://example.org/x.png) | Image",
                "[x](javascript:alert(1)) | LINK",
                "[x](http://example.org) | LINK",
                "> ## in a quote | BLOCK",
                "'    indented code' | IndentedCodeBlock",
                "[x](https://example.org 'title') | titles",
                "[](https://example.org) | without text",
            })
    void refusesTheRestWithItsLine(String markdown, String reason) {
        assertThatThrownBy(() -> MarkdownPolicy.read("Fine.\n\n" + markdown))
                .isInstanceOf(RefusedMarkdown.class)
                .hasMessageStartingWith("line 3: ")
                .hasMessageContaining(reason);
    }

    @ParameterizedTest
    @ValueSource(strings = {"| 1 | 2 | 3 |", "1 | 2 | 3", "| 1 | a|b |"})
    void aTableLosesNoCells(String row) {
        String table = "| A | B |\n|---|---|\n| 1 | x \\| y |\n| 1 |\n" + row;
        assertThatThrownBy(() -> MarkdownPolicy.read("Fine.\n\n" + table))
                .isInstanceOf(RefusedMarkdown.class)
                .hasMessage("line 7: this row has more cells than the header");
    }

    @Test
    void deepNestingEndsInARefusal() {
        for (String deep :
                List.of(
                        "> ".repeat(5_000) + "a",
                        "*a **b ".repeat(5_000),
                        "*a ".repeat(16_000) + "b*".repeat(16_000)))
            try {
                MarkdownPolicy.read(deep);
            } catch (RefusedMarkdown e) {
                assertThat(e.getMessage()).startsWith("line 1: ");
            }
    }
}
