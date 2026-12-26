package com.bandup.modules.community.policy;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.bandup.common.exception.ApiException;
import com.bandup.modules.community.exception.CommunityError;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.util.Map;

class RichTextPolicyTest {
    private static final JsonMapper JSON = JsonMapper.shared();

    private static JsonNode doc(String blocks) {
        return JSON.readTree("{\"type\":\"doc\",\"content\":[" + blocks + "]}");
    }

    private static String paragraph(String inner) {
        return "{\"type\":\"paragraph\",\"content\":[" + inner + "]}";
    }

    private static String text(String words) {
        return "{\"type\":\"text\",\"text\":" + JSON.writeValueAsString(words) + "}";
    }

    private static String link(String href) {
        return "{\"type\":\"text\",\"text\":\"x\",\"marks\":[{\"type\":\"link\",\"attrs\":{\"href\":"
                + JSON.writeValueAsString(href)
                + "}}]}";
    }

    private static void refused(JsonNode tree, String reason) {
        assertThatThrownBy(() -> RichTextPolicy.read(tree))
                .isInstanceOfSatisfying(
                        ApiException.class,
                        e -> {
                            assertThat(e.code()).isEqualTo(CommunityError.CONTENT_REFUSED);
                            assertThat(((Map<?, ?>) e.details()).get("reason")).isEqualTo(reason);
                        });
    }

    @Test
    void keepsEveryBlockItKnows() {
        String all =
                """
                {"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"Một"}]},
                {"type":"paragraph","content":[
                  {"type":"text","text":"đậm","marks":[{"type":"bold"},{"type":"italic"}]},
                  {"type":"hardBreak"},
                  {"type":"text","text":"link","marks":[{"type":"link","attrs":{"href":"/practice"}}]}]},
                {"type":"orderedList","attrs":{"start":3},"content":[{"type":"listItem","content":[
                  {"type":"paragraph"},{"type":"bulletList","content":[
                    {"type":"listItem","content":[{"type":"paragraph"}]}]}]}]},
                {"type":"blockquote","content":[{"type":"paragraph"}]},
                {"type":"callout","attrs":{"tone":"TIP"},"content":[{"type":"paragraph"}]},
                {"type":"image","attrs":{"imageId":"00000000-0000-7000-8000-000000000001","alt":"Ảnh"}},
                {"type":"table","content":[
                  {"type":"tableRow","content":[{"type":"tableHeader","content":[{"type":"paragraph"}]}]},
                  {"type":"tableRow","content":[{"type":"tableCell","content":[{"type":"paragraph"}]}]}]},
                {"type":"horizontalRule"}
                """;
        var tree = doc(all);
        assertThat((JsonNode) JSON.valueToTree(RichTextPolicy.read(tree))).isEqualTo(tree);
    }

    @ParameterizedTest
    @ValueSource(
            strings = {
                "{\"type\":\"script\",\"content\":[]}",
                "{\"type\":\"iframe\",\"attrs\":{\"src\":\"https://evil.test\"}}",
                "{\"type\":\"doc\"}",
                "{\"type\":\"text\",\"text\":\"loose\"}",
                "{\"type\":[\"paragraph\"]}",
                "{\"type\":\"listItem\",\"content\":[{\"type\":\"paragraph\"}]}",
                "{\"type\":\"heading\",\"attrs\":{\"level\":2},\"content\":[{\"type\":\"hardBreak\"}]}"
            })
    void refusesBlocks(String block) {
        refused(doc(block), "BLOCK");
    }

    @ParameterizedTest
    @ValueSource(
            strings = {
                "{\"type\":\"paragraph\",\"attrs\":{\"onclick\":\"alert(1)\"}}",
                "{\"type\":\"paragraph\",\"attrs\":{\"style\":\"position:fixed\"}}",
                "{\"type\":\"paragraph\",\"html\":\"<img src=x onerror=alert(1)>\"}",
                "{\"type\":\"heading\",\"attrs\":{\"level\":1}}",
                "{\"type\":\"heading\",\"attrs\":{\"level\":\"2\"}}",
                "{\"type\":\"heading\"}",
                "{\"type\":\"callout\",\"attrs\":{\"tone\":\"evil\"}}",
                "{\"type\":\"image\",\"attrs\":{\"imageId\":\"https://evil.test/x.png\"}}",
                "{\"type\":\"image\",\"attrs\":{\"src\":\"https://evil.test/x.png\"}}",
                "{\"type\":\"image\"}"
            })
    void refusesAttributes(String block) {
        refused(doc(block), "ATTRIBUTE");
    }

    @ParameterizedTest
    @ValueSource(
            strings = {
                "javascript:alert(1)",
                "JaVaScRiPt:alert(1)",
                " javascript:alert(1)",
                "java\tscript:alert(1)",
                "data:text/html,<script>alert(1)</script>",
                "vbscript:x",
                "http://plain.test",
                "//evil.test",
                "/\\evil.test",
                "\\\\evil.test",
                "https:evil",
                "https://",
                "https://user:pw@evil.test",
                "https://evil.test/\"onmouseover=alert(1)",
                "mailto:a@b.test",
                "practice",
                "#top",
                ""
            })
    void refusesLinks(String href) {
        refused(doc(paragraph(link(href))), "LINK");
    }

    @ParameterizedTest
    @ValueSource(
            strings = {
                "https://ulis.vnu.edu.vn/đề-thi?x=1#a",
                "HTTPS://a.test",
                "/",
                "/blog/x?y=1"
            })
    void keepsLinks(String href) {
        assertThat(RichTextPolicy.isSafe(href)).isTrue();
    }

    @Test
    void refusesMarks() {
        refused(
                doc(
                        paragraph(
                                "{\"type\":\"text\",\"text\":\"x\",\"marks\":[{\"type\":\"style\"}]}")),
                "MARK");
        refused(
                doc(
                        paragraph(
                                "{\"type\":\"text\",\"text\":\"x\",\"marks\":[{\"type\":\"bold\"},{\"type\":\"bold\"}]}")),
                "MARK");
        refused(
                doc(
                        paragraph(
                                "{\"type\":\"text\",\"text\":\"x\",\"marks\":[{\"type\":\"link\",\"attrs\":{\"href\":\"/\",\"target\":\"x\"}}]}")),
                "ATTRIBUTE");
    }

    @Test
    void refusesWhatIsTooDeepOrTooMuch() {
        String nested = "{\"type\":\"paragraph\"}";
        for (int i = 0; i < 50; i++)
            nested =
                    "{\"type\":\"bulletList\",\"content\":[{\"type\":\"listItem\",\"content\":["
                            + nested
                            + "]}]}";
        refused(doc(nested), "DEPTH");
        refused(
                doc(("{\"type\":\"paragraph\"},".repeat(4_000)) + "{\"type\":\"paragraph\"}"),
                "SIZE");
        refused(doc(paragraph(text("a".repeat(60_001)))), "SIZE");
        refused(doc(paragraph(link("/") + ("," + link("/")).repeat(30))), "LINKS");
        String picture =
                "{\"type\":\"image\",\"attrs\":{\"imageId\":\"00000000-0000-7000-8000-000000000001\"}}";
        refused(doc(picture + ("," + picture).repeat(30)), "IMAGES");
    }

    @Test
    void refusesOtherShapes() {
        refused(JSON.readTree("null"), "SHAPE");
        refused(JSON.readTree("\"<b>hi</b>\""), "SHAPE");
        refused(JSON.readTree("{\"type\":\"doc\",\"content\":{}}"), "SHAPE");
        refused(doc("{\"type\":\"bulletList\"}"), "SHAPE");
        refused(doc(paragraph(text(""))), "SHAPE");
        refused(doc(paragraph(text("a\u0000b"))), "CHARACTER");
        refused(doc(paragraph("{\"type\":\"text\",\"text\":\"\\ud800\"}")), "CHARACTER");
        String cell = "{\"type\":\"tableCell\"}";
        refused(
                doc(
                        "{\"type\":\"table\",\"content\":[{\"type\":\"tableRow\",\"content\":["
                                + cell
                                + "]},{\"type\":\"tableRow\",\"content\":["
                                + cell
                                + ","
                                + cell
                                + "]}]}"),
                "TABLE");
    }

    @Test
    void describesTheText() {
        String words = "Từ vựng ".repeat(150);
        var doc =
                RichTextPolicy.read(
                        doc(
                                "{\"type\":\"heading\",\"attrs\":{\"level\":2},\"content\":["
                                        + text("Mở đầu")
                                        + "]},"
                                        + paragraph(text(words))));
        assertThat(RichTextPolicy.text(doc)).startsWith("Mở đầu\nTừ vựng Từ");
        assertThat(RichTextPolicy.excerpt(doc))
                .startsWith("Từ vựng")
                .endsWith("…")
                .hasSizeLessThan(182);
        assertThat(RichTextPolicy.readingMinutes(doc)).isEqualTo(2);
        assertThat(RichTextPolicy.readingMinutes(RichTextPolicy.read(doc("")))).isEqualTo(1);
    }

    @Test
    void foldsVietnamese() {
        assertThat(SearchTextPolicy.fold("Đề thi  VSTEP: Từ-vựng, 6.0!"))
                .isEqualTo("de thi vstep tu vung 6 0");
        assertThat(SearchTextPolicy.words(" Đọc  đọc hiểu "))
                .containsExactly("doc", "hieu", "", "", "", "");
        assertThat(SearchTextPolicy.words("!!!")).isEqualTo(SearchTextPolicy.NO_WORDS);
        assertThat(SearchTextPolicy.slug("Từ IELTS 6.0 sang VSTEP?", "bai"))
                .isEqualTo("tu-ielts-6-0-sang-vstep");
        assertThat(SearchTextPolicy.slug("日本", "bai")).isEqualTo("bai");
        assertThat(SearchTextPolicy.slug("một ".repeat(50), "bai"))
                .hasSizeLessThanOrEqualTo(80)
                .endsWith("mot");
    }
}
