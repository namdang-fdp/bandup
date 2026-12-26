package com.bandup.modules.content.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.tuple;

import com.bandup.common.exception.ApiException;
import com.bandup.infrastructure.storage.ObjectStorageTest;
import com.bandup.infrastructure.storage.StorageStack;
import com.bandup.modules.content.api.dto.ListeningClip;
import com.bandup.modules.content.api.dto.ListeningSource;
import com.bandup.modules.content.api.dto.TestKey;
import com.bandup.modules.content.api.dto.TestOutline;
import com.bandup.modules.content.api.dto.TestPaper;
import com.bandup.modules.content.catalog.CatalogApiTestBase;
import com.bandup.modules.content.catalog.TestFixtures;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;

import org.assertj.core.api.ThrowableAssert.ThrowingCallable;
import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.io.IOException;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

class ContentApiTest extends CatalogApiTestBase {
    private static ObjectNode vstep(TestKind kind, Skill skill) {
        return json(TestFixtures.toRequest(TestFixtures.vstep(kind, skill)));
    }

    private UUID store(ObjectNode request, String status) {
        return UUID.fromString(stored(request, status));
    }

    private List<UUID> sections(UUID test) {
        return content.outline(test).sections().stream().map(TestOutline.Section::id).toList();
    }

    @Test
    void outlineFollowsThePaper() {
        UUID id = store(vstep(TestKind.FULL, null), "PUBLISHED");
        var outline = content.outline(id);
        assertThat(outline.examCode()).isEqualTo("VSTEP");
        assertThat(outline.kind()).isEqualTo("FULL");
        assertThat(outline.open()).isTrue();
        assertThat(outline.sections()).hasSize(12);
        var second = outline.sections().get(1);
        assertThat(second.skill()).isEqualTo("LISTENING");
        assertThat(second.partCode()).isEqualTo("LISTENING_PART_2");
        assertThat(second.questionIds())
                .hasSize(12)
                .isEqualTo(
                        content
                                .paper(id, Set.of(second.id()))
                                .sections()
                                .getFirst()
                                .groups()
                                .stream()
                                .flatMap(group -> group.questions().stream())
                                .map(TestPaper.Question::id)
                                .toList());
    }

    @Test
    void paperHasOnlyTheChosenSections() {
        UUID id = store(vstep(TestKind.SKILL, Skill.READING), "PUBLISHED");
        UUID other = store(vstep(TestKind.PART, Skill.READING), "PUBLISHED");
        var parts = sections(id);
        var chosen = new HashSet<>(List.of(parts.get(2), parts.get(0), sections(other).get(0)));
        assertThat(content.paper(id, chosen).sections())
                .extracting(TestPaper.Section::id)
                .containsExactly(parts.get(0), parts.get(2));
    }

    @Test
    void keyCarriesWhatGradingNeeds() {
        UUID id =
                store(
                        json(TestFixtures.toRequest(TestFixtures.ielts(TestKind.FULL, null))),
                        "PUBLISHED");
        var key = content.key(id);
        assertThat(key.sections()).extracting(TestKey.Section::id).isEqualTo(sections(id));
        var part = key.sections().get(2);
        assertThat(part.transcript()).isEqualTo("Hello, and welcome.");
        assertThat(part.groups().getFirst().transcript()).isEqualTo("Group transcript");
        var many = part.groups().getFirst().questions().getFirst();
        assertThat(many.shape()).isEqualTo("MANY");
        assertThat(many.answers()).containsExactly("A", "C");
        assertThat(many.points()).isEqualByComparingTo("2");
        assertThat(many.explanationVi()).isEqualTo("Vì bài nói vậy.");
        assertThat(many.explanationEn()).isEqualTo("The text says so.");
        assertThat(
                        key.sections().stream()
                                .flatMap(section -> section.groups().stream())
                                .flatMap(group -> group.questions().stream())
                                .map(TestKey.Question::shape))
                .contains("ONE", "MANY", "TEXT", "OPEN");
        var essay = key.sections().get(8).groups().getFirst().questions().getFirst();
        assertThat(essay.answers()).isEmpty();
        assertThat(essay.explanationVi()).isNull();
    }

    @Test
    void draftsDoNotExist() {
        UUID draft = store(vstep(TestKind.PART, Skill.LISTENING), "DRAFT");
        UUID inReview = store(vstep(TestKind.PART, Skill.LISTENING), "IN_REVIEW");
        for (UUID id : List.of(draft, inReview, UUID.randomUUID()))
            for (ThrowingCallable read :
                    List.<ThrowingCallable>of(
                            () -> content.outline(id),
                            () -> content.paper(id, Set.of()),
                            () -> content.key(id)))
                assertThatThrownBy(read)
                        .isInstanceOf(ApiException.class)
                        .hasMessage("Resource not found");
        assertThat(content.titles(List.of(draft, inReview, UUID.randomUUID()))).isEmpty();
    }

    @Test
    void onlyQuestionsOfTheTestAreReported() {
        UUID id = store(vstep(TestKind.PART, Skill.READING), "PUBLISHED");
        UUID other = store(vstep(TestKind.PART, Skill.READING), "PUBLISHED");
        UUID draft = store(vstep(TestKind.PART, Skill.READING), "DRAFT");
        UUID learner = UUID.fromString(userId("learner"));
        UUID question = content.outline(id).sections().getFirst().questionIds().getFirst();
        UUID foreign = content.outline(other).sections().getFirst().questionIds().getFirst();
        for (ThrowingCallable report :
                List.<ThrowingCallable>of(
                        () -> content.flag(id, foreign, learner, "TYPO", null),
                        () -> content.flag(draft, null, learner, "TYPO", null)))
            assertThatThrownBy(report)
                    .isInstanceOf(ApiException.class)
                    .hasMessage("Resource not found");
        var first = content.flag(id, question, learner, "TYPO", "note");
        assertThat(content.flag(id, question, learner, "TYPO", null)).isEqualTo(first);
        assertThat(count("question_flag")).isEqualTo(1);
    }

    @Test
    void archivedStaysReadable() {
        UUID id = store(vstep(TestKind.PART, Skill.READING).put("title", "Old"), "ARCHIVED");
        assertThat(content.outline(id).open()).isFalse();
        assertThat(content.paper(id, Set.copyOf(sections(id))).sections()).hasSize(1);
        assertThat(content.key(id).sections()).hasSize(1);
        assertThat(content.titles(List.of(id))).containsExactly(Map.entry(id, "Old"));
    }

    private static void transcript(JsonNode owner, String text) {
        ((ObjectNode) owner.path("content")).put("transcript", text);
    }

    @Test
    void clipsFollowTheAudio() throws IOException {
        var request = vstep(TestKind.FULL, null);
        var parts = request.path("sections");
        for (var owner :
                List.of(
                        parts.get(0),
                        parts.get(1).at("/groups/0"),
                        parts.get(1).at("/groups/1"),
                        parts.get(1).at("/groups/2"),
                        parts.get(2)))
            attach(owner, "AUDIO", upload("reviewer", "AUDIO", "audio/mpeg", "sound"));
        transcript(parts.get(0), "First part.");
        transcript(parts.get(1).at("/groups/0"), "First talk.");
        transcript(parts.get(1).at("/groups/1"), " ");
        transcript(parts.get(1).at("/groups/2"), "Third talk.");
        transcript(parts.get(2), null);
        UUID id = store(request, "PUBLISHED");

        var clips = content.listeningClips(id);
        assertThat(clips)
                .extracting(ListeningClip::partCode, ListeningClip::transcript)
                .containsExactly(
                        tuple("LISTENING_PART_1", "First part."),
                        tuple("LISTENING_PART_2", "First talk."),
                        tuple("LISTENING_PART_2", "Third talk."),
                        tuple("LISTENING_PART_3", "Group transcript"));
        assertThat(clips.getFirst().id()).isEqualTo(sections(id).getFirst());
        assertThat(clips).extracting(ListeningClip::id).doesNotHaveDuplicates();
        assertThat(
                        ObjectStorageTest.get(
                                        content.clipMedia(id, clips.get(1).id()).urls().getFirst())
                                .text())
                .isEqualTo("sound");
    }

    @Test
    void listeningClipsAreOnlyThoseOfOpenTests() throws IOException {
        var request = vstep(TestKind.PART, Skill.LISTENING).put("title", "Practice test");
        var part = request.path("sections").get(0);
        attach(part, "AUDIO", upload("reviewer", "AUDIO", "audio/mpeg", "sound"));
        transcript(part, "First part.");
        UUID id = store(request, "PUBLISHED");
        store(vstep(TestKind.PART, Skill.READING), "PUBLISHED");
        store(vstep(TestKind.PART, Skill.LISTENING), "DRAFT");

        assertThat(content.listeningSources()).extracting(ListeningSource::id).containsExactly(id);
        var clip = content.listeningClips(id).getFirst();
        assertThat(clip.id()).isEqualTo(sections(id).getFirst());
        assertThat(clip.source()).isEqualTo("VSTEP");
        assertThat(clip.testTitle()).isEqualTo("Practice test");
        assertThat(clip.transcript()).isEqualTo("First part.");
        assertThat(clip.publishedAt()).isNotNull();
        var media = content.clipMedia(id, clip.id());
        assertThat(ObjectStorageTest.get(media.urls().getFirst()).text()).isEqualTo("sound");
        assertThat(content.clipMediaForAi(id, clip.id()).orElseThrow())
                .startsWith(StorageStack.endpoint());

        jdbc.update("UPDATE content.test SET status = 'ARCHIVED' WHERE id = ?", id);
        assertThat(content.listeningSources()).isEmpty();
        assertThat(content.listeningClips(id)).isEmpty();
        assertThat(content.clipMediaForAi(id, clip.id())).isEmpty();
        assertThatThrownBy(() -> content.clipMedia(id, clip.id()))
                .isInstanceOf(ApiException.class)
                .hasMessage("Resource not found");
    }

    @Test
    void severalFilesHaveNoTimeAxis() throws IOException {
        var request = vstep(TestKind.PART, Skill.LISTENING);
        var part = request.path("sections").get(0);
        for (int i = 0; i < 2; i++)
            attach(part, "AUDIO", upload("reviewer", "AUDIO", "audio/mpeg", "sound"));
        transcript(part, "First part.");
        UUID id = store(request, "PUBLISHED");
        UUID clip = content.listeningClips(id).getFirst().id();
        assertThat(content.clipMedia(id, clip).urls()).hasSize(2);
        assertThat(content.clipMediaForAi(id, clip)).isEmpty();
    }
}
