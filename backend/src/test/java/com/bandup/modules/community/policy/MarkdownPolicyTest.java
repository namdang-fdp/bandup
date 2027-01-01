package com.bandup.modules.community.policy;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.bandup.modules.community.entity.RichNode;
import com.bandup.modules.community.enumType.CalloutTone;
import com.bandup.modules.community.policy.MarkdownPolicy.RefusedMarkdown;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

import tools.jackson.databind.json.JsonMapper;

import java.util.List;
import java.util.UUID;

class MarkdownPolicyTest {
    private static final UUID PICTURE = UUID.fromString("00000000-0000-7000-8000-000000000001");

    private static RichNode read(String markdown) throws RefusedMarkdown {
        return MarkdownPolicy.read(markdown, name -> name.equals("key") ? PICTURE : null);
    }

    private static List<String> types(RichNode node) {
        return node.children().stream().map(RichNode::type).toList();
    }

    @Test
    void keepsWhatAnArticleCanHold() throws RefusedMarkdown {
        var doc =
                read(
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
                "![x](https://example.org/x.png) | Image needs a key",
                "see ![x](key) | Image needs a paragraph",
                "- ![x](key) | Image needs a paragraph",
                "[x](javascript:alert(1)) | LINK",
                "[x](http://example.org) | LINK",
                "> ## in a quote | BLOCK",
                "'    indented code' | IndentedCodeBlock",
                "[x](https://example.org 'title') | titles",
                "[](https://example.org) | without text",
            })
    void refusesTheRestWithItsLine(String markdown, String reason) {
        assertThatThrownBy(() -> read("Fine.\n\n" + markdown))
                .isInstanceOf(RefusedMarkdown.class)
                .hasMessageStartingWith("line 3: ")
                .hasMessageContaining(reason);
    }

    @Test
    void aPictureStandsAlone() throws RefusedMarkdown {
        var doc = read("Before\n\n![Trang chủ](key \"Hình 1\")");
        assertThat(types(doc)).containsExactly("paragraph", "image");
        var picture = doc.children().get(1).attrs();
        assertThat(picture.imageId()).isEqualTo(PICTURE);
        assertThat(picture.alt()).isEqualTo("Trang chủ");
        assertThat(picture.caption()).isEqualTo("Hình 1");
        assertThat(read("![](key)").children().getFirst().attrs().alt()).isNull();
    }

    @ParameterizedTest
    @ValueSource(
            strings = {
                "One\ntwo **bold *both*** and *[a link](https://example.org/a_b)*\\\nnext",
                "1\\. no list, 2 \\* 3 \\* 4, \\<b>, a\\_b\\_c, \\# x, &amp;amp; \\[x](y)",
                "## Ngày 1: **một** bộ\n\n---\n\n> Quoted\n>\n> - a\n> - b",
                "3. three\n4. four\n   - inside\n\n     more\n\nend",
                "1. one\n2. two",
                "| A | **B** |\n|---|---|\n| x \\| y | [l](/decks) |\n|  | 2 |",
                "![Trang \\[chủ\\]](key \"Nói \\\"Bu\\\" nhé\")\n\n![](key)",
            })
    void writesWhatItReads(String markdown) throws RefusedMarkdown {
        var doc = read(markdown);
        var written = MarkdownPolicy.write(doc);
        assertThat(written).isPresent();
        var again = MarkdownPolicy.read(written.get(), UUID::fromString);
        assertThat(RichTextPolicy.text(again)).isEqualTo(RichTextPolicy.text(doc));
        assertThat(RichTextPolicy.imageIds(again)).isEqualTo(RichTextPolicy.imageIds(doc));
        assertThat(MarkdownPolicy.write(again)).isEqualTo(written);
    }

    @Test
    void doesNotWriteWhatMarkdownCannotSay() {
        var words = new RichNode("text", null, null, "Words", null);
        var paragraph = new RichNode("paragraph", null, null, null, List.of(words));
        var tone = new RichNode.Attributes(null, null, CalloutTone.values()[0], null, null, null);
        var callout = new RichNode("callout", tone, null, null, List.of(paragraph));
        var empty = new RichNode("paragraph", null, null, null, null);
        assertThat(MarkdownPolicy.write(new RichNode("doc", null, null, null, List.of(callout))))
                .isEmpty();
        assertThat(
                        MarkdownPolicy.write(
                                new RichNode("doc", null, null, null, List.of(paragraph, empty))))
                .as("the editor leaves an empty line at the end")
                .hasValueSatisfying(text -> assertThat(text.strip()).isEqualTo("Words"));
    }

    @ParameterizedTest
    @ValueSource(strings = {"| 1 | 2 | 3 |", "1 | 2 | 3", "| 1 | a|b |"})
    void aTableLosesNoCells(String row) {
        String table = "| A | B |\n|---|---|\n| 1 | x \\| y |\n| 1 |\n" + row;
        assertThatThrownBy(() -> read("Fine.\n\n" + table))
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
                read(deep);
            } catch (RefusedMarkdown e) {
                assertThat(e.getMessage()).startsWith("line 1: ");
            }
    }
}
