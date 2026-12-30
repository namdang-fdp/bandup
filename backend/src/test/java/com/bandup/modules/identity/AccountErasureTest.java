package com.bandup.modules.identity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.awaitility.Awaitility.await;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.bandup.common.erasure.PersonalData;
import com.bandup.database.PersonalDataInventory;
import com.bandup.database.PersonalDataInventory.Fate;
import com.bandup.database.PostgresTestBase;
import com.bandup.infrastructure.ai.AiServiceAdapter;
import com.bandup.infrastructure.auth.BetterAuthAdapter;
import com.bandup.infrastructure.storage.ObjectStorage;
import com.bandup.modules.identity.ErasureFixtures.Person;
import com.bandup.modules.identity.exception.ErasureStoppedException;
import com.bandup.modules.identity.job.ErasureJob;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import tools.jackson.databind.json.JsonMapper;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.UUID;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Deletes one of three people who each have something in every table. Nothing of the others may
 * change, and nothing of the one may stay but what docs/architecture/personal-data.md keeps.
 */
@SpringBootTest(properties = "jobrunr.background-job-server.enabled=false")
class AccountErasureTest {
    private static final Person KIM = Person.of("kimreader");
    private static final Person LEE = Person.of("leereader");

    /**
     * What may happen to a row that names two people: it goes with the one it belongs to, or it
     * loses the id and the words of the one.
     */
    private static final Set<String> TOUCHED =
            """
            billing.bonus_use: gone, granted_by
            billing.payment_order: buyer_erased
            community.block: gone
            community.comment: author_id, content, deleted_at, gone
            community.friendship: gone
            community.post_reaction: gone
            community.post_review: actor_id, gone
            community.report: closed_by, gone, note, reporter_id
            community.saved_post: gone
            content.question_flag: gone, note, reporter_id, resolved_by
            content.test: derived_from_test_id
            content.test_review: actor_id, gone
            control.admin_action: actor_id
            control.announcement: created_by
            control.feature_person: created_by
            engagement.friend_pair: gone
            engagement.notification: gone
            identity.user_role: gone
            intake.item_view: gone
            intake.package_action: actor_id, gone
            practice.attempt: status, updated_at
            practice.clip: open, source_name, source_url, timing, title, transcript_hash, updated_at
            practice.placement_paper: gone
            practice.speaking_session: examiner_id
            room.call_hidden: gone
            room.message_reaction: gone
            room.room: host_id, updated_at
            room.room_ban: gone
            room.room_invite: gone
            room.room_member: gone, role
            room.room_message: gone, reply_to_id
            room.room_report: gone, handled_by, note, reporter_id
            room.study_plan: created_by
            room.study_session: room_id
            room.study_task: room_id
            vocabulary.deck_flag: gone, note, reporter_id, resolved_by
            vocabulary.deck_review: actor_id, gone
            """
                    .lines()
                    .collect(Collectors.toCollection(TreeSet::new));

    /** A table in the middle of each part. The parts without tables fail by themselves. */
    private static final Map<String, String> MIDDLE =
            Map.ofEntries(
                    Map.entry("room", "room.room_member"),
                    Map.entry("community", "community.post"),
                    Map.entry("engagement", "engagement.reminder"),
                    Map.entry("analytics", "analytics.attempt_analysis"),
                    Map.entry("practice", "practice.attempt_section"),
                    Map.entry("vocabulary", "vocabulary.vocab_item"),
                    Map.entry("content", "content.question"),
                    Map.entry("intake", "intake.package"),
                    Map.entry("town", "town.visit"),
                    Map.entry("monitor", "monitor.user_day"),
                    Map.entry("control", "control.announcement"),
                    Map.entry("billing", "billing.subscription"),
                    Map.entry("identity", "identity.app_user"));

    @MockitoBean BetterAuthAdapter auth;
    @MockitoBean AiServiceAdapter ai;
    @MockitoBean ObjectStorage storage;
    @Autowired JdbcTemplate jdbc;
    @Autowired ErasureJob job;
    @Autowired List<PersonalData> parts;

    final JsonMapper json = JsonMapper.shared();
    final Set<String> deletedFiles = new TreeSet<>();
    ErasureFixtures fixtures;
    Map<String, List<String>> before;

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) throws Exception {
        PostgresTestBase.registerFresh(registry, "account_erasure");
        // It would take out whoever waits, as there is no speaking room here.
        registry.add("bandup.speaking.queue.tick", () -> "P1D");
    }

    @BeforeEach
    void threePeople() {
        fixtures = new ErasureFixtures(jdbc);
        when(ai.configured()).thenReturn(true);
        when(storage.configured()).thenReturn(true);
        doAnswer(call -> deletedFiles.add(call.getArgument(0))).when(storage).delete(anyString());
        if (jdbc.queryForObject("SELECT count(*) FROM identity.app_user", Integer.class) == 0) {
            fixtures.own(KIM);
            fixtures.own(LEE);
            fixtures.meet(KIM, LEE);
            fixtures.meet(LEE, KIM);
        }
        jdbc.update("DELETE FROM practice.placement_paper");
        before = fixtures.rows();
    }

    Person arrives(String key) {
        var person = Person.of(key);
        fixtures.own(person);
        fixtures.meet(person, KIM);
        fixtures.meet(KIM, person);
        // One paper for each skill, so these two cannot come from the files.
        jdbc.update(
                "INSERT INTO practice.placement_paper VALUES ('READING', ?, ?, now()), ('LISTENING', ?, ?, now())",
                KIM.thing("test"),
                person.id(),
                person.thing("test"),
                KIM.id());
        jdbc.update(
                "INSERT INTO platform.event_publication (id, listener_id, event_type, serialized_event, publication_date, completion_date)"
                        + " VALUES (gen_random_uuid(), 'listener', 'event', ?, now(), now())",
                "{\"userId\":\"" + person.id() + "\"}");
        return person;
    }

    UUID order(Person person) {
        UUID id = UUID.randomUUID();
        jdbc.update(
                "INSERT INTO identity.account_erasure (id, user_id, status, starts_at, was_locked, restored, restarts, created_at, updated_at)"
                        + " VALUES (?, ?, 'WAITING', now(), false, false, 0, now(), now())",
                id,
                person.id());
        for (int i = 0; i < PersonalData.ORDER.size(); i++)
            jdbc.update(
                    "INSERT INTO identity.account_erasure_step (id, erasure_id, part, position, state, created_at, updated_at)"
                            + " VALUES (gen_random_uuid(), ?, ?, ?, 'WAITING', now(), now())",
                    id,
                    PersonalData.ORDER.get(i),
                    i);
        return id;
    }

    void erase(Person person) {
        UUID order = order(person);
        job.run(order);
        assertThat(status(order)).isEqualTo("DONE");
        settle();
    }

    String status(UUID order) {
        return jdbc.queryForObject(
                "SELECT status FROM identity.account_erasure WHERE id = ?", String.class, order);
    }

    /** Listeners work on their own time. */
    void settle() {
        await().untilAsserted(() ->
                assertThat(
                                jdbc.queryForObject(
                                        "SELECT count(*) FROM platform.event_publication WHERE completion_date IS NULL",
                                        Integer.class))
                        .isZero());
    }

    Set<String> files(Map<String, List<String>> rows) {
        var keys = new TreeSet<String>();
        var key = Pattern.compile("\"(media/[^\"]+)\"");
        rows.forEach((table, all) -> {
            if (!table.startsWith("platform."))
                for (String row : all) {
                    var found = key.matcher(row);
                    while (found.find()) keys.add(found.group(1));
                }
        });
        return keys;
    }

    /** Where the person's id stands. */
    Set<String> traces(Person person) {
        var found = new TreeSet<String>();
        for (var column :
                jdbc.queryForList(
                        "SELECT c.table_schema || '.' || c.table_name AS place, c.column_name AS name, c.udt_name AS type"
                                + " FROM information_schema.columns c JOIN information_schema.tables t USING (table_schema, table_name)"
                                + " WHERE t.table_type = 'BASE TABLE' AND c.table_schema NOT IN ('pg_catalog', 'information_schema')"
                                + " AND c.udt_name IN ('uuid', '_uuid', 'text', 'varchar', 'jsonb')")) {
            String place = (String) column.get("place");
            String name = "\"" + column.get("name") + "\"";
            Integer rows =
                    jdbc.queryForObject(
                            "SELECT count(*) FROM %s WHERE %s::text LIKE ? OR %s::text LIKE ?"
                                    .formatted(place, name, name),
                            Integer.class,
                            "%" + person.id() + "%",
                            "%" + person.key() + "%");
            if (rows > 0) found.add(place + "." + column.get("name"));
        }
        return found;
    }

    @Test
    void theFilesFillEveryDeclaredColumn() {
        var person = arrives("sampleperson");
        jdbc.update(
                "INSERT INTO platform.erased_object VALUES (?, 'room', 'media/x')", person.id());
        var traces = traces(person);
        var missing = new TreeSet<String>();
        PersonalDataInventory.read()
                .forEach((place, fate) -> {
                    boolean column = place.split("\\.").length == 3;
                    boolean ours = !place.startsWith("auth.") && !place.startsWith("ai_cost.");
                    if (column && ours && fate != Fate.NOBODY && fate != Fate.EXPIRE)
                        missing.add(place);
                });
        missing.removeAll(traces);
        // Files have a name of their own; whether they go is asserted by name.
        missing.removeIf(place -> place.endsWith("_key"));
        missing.remove("intake.package.token_id"); // Of a token that is the person's.
        missing.remove("identity.account_erasure.user_id");
        assertThat(missing).isEmpty();
        erase(person);
    }

    @Test
    void takesOnePersonOutAndLeavesTheOthersAsTheyWere() {
        var person = arrives("erasedperson");
        var during = fixtures.rows();
        var allFiles = files(during);
        erase(person);

        var after = fixtures.rows();
        assertThat(ErasureFixtures.added(after, before))
                .as("rows of others that changed")
                .isEmpty();

        assertThat(kept()).containsAll(traces(person));

        var expected = new TreeSet<>(allFiles);
        expected.removeAll(files(after));
        assertThat(deletedFiles).isEqualTo(expected);
        verify(ai).forget(person.id());
        verify(auth).erase(any(), eq("auth-erasedperson"), eq("en"), eq(false));

        assertThat(changes(during, after, person)).isEqualTo(TOUCHED);
    }

    /** What happened to rows somebody else had a part in: gone, or with these columns changed. */
    Set<String> changes(
            Map<String, List<String>> during, Map<String, List<String>> after, Person person) {
        var changes = new TreeMap<String, Set<String>>();
        during.forEach((table, rows) -> {
            if (table.startsWith("platform.") || table.startsWith("identity.account_erasure"))
                return;
            var gone = new ArrayList<>(rows);
            gone.removeAll(after.get(table));
            var fresh = new ArrayList<>(after.get(table));
            fresh.removeAll(rows);
            for (String row : gone) {
                var old = json.readTree(row);
                var now =
                        fresh.stream()
                                .map(json::readTree)
                                .filter(next ->
                                        old.has("id") && old.get("id").equals(next.get("id")))
                                .findFirst();
                if (now.isPresent())
                    old.propertyNames().stream()
                            .filter(name -> !old.get(name).equals(now.get().get(name)))
                            .forEach(name ->
                                    changes.computeIfAbsent(table, any -> new TreeSet<>())
                                            .add(name));
                else if (row.contains(KIM.id().toString()))
                    changes.computeIfAbsent(table, any -> new TreeSet<>()).add("gone");
            }
        });
        return changes.entrySet().stream()
                .map(entry -> entry.getKey() + ": " + String.join(", ", entry.getValue()))
                .collect(Collectors.toCollection(TreeSet::new));
    }

    @Test
    void goesOnWhereItStoppedAndEndsTheSame() {
        var smooth = arrives("smoothperson");
        var order = order(smooth);
        job.run(order);
        settle();
        var once = fixtures.rows();
        deletedFiles.clear();
        // Whatever was lost, down to the note of what is done, everything can run again.
        jdbc.update(
                "UPDATE identity.account_erasure SET status = 'RUNNING', finished_at = NULL WHERE id = ?",
                order);
        jdbc.update(
                "UPDATE identity.account_erasure_step SET state = 'WAITING', finished_at = NULL WHERE erasure_id = ?",
                order);
        job.run(order);
        settle();
        assertThat(rowsWithoutOrders(fixtures.rows())).isEqualTo(rowsWithoutOrders(once));
        assertThat(deletedFiles).isEmpty();
    }

    @Test
    void aFailureInAnyPartIsMadeUpForByTheNextRun() {
        var person = arrives("brokenperson");
        var during = fixtures.rows();
        var order = order(person);
        for (String part : PersonalData.ORDER) {
            breaks(part, true);
            assertThatThrownBy(() -> job.run(order))
                    .isInstanceOf(ErasureStoppedException.class)
                    .hasMessageContaining(part);
            assertThat(status(order)).isEqualTo("FAILED");
            assertThat(
                            jdbc.queryForObject(
                                    "SELECT part FROM identity.account_erasure_step WHERE erasure_id = ? AND state = 'FAILED'",
                                    String.class,
                                    order))
                    .isEqualTo(part);
            breaks(part, false);
        }
        job.run(order);
        settle();

        assertThat(status(order)).isEqualTo("DONE");
        var after = fixtures.rows();
        assertThat(ErasureFixtures.added(after, before)).isEmpty();
        assertThat(changes(during, after, person)).isEqualTo(TOUCHED);
        assertThat(kept()).containsAll(traces(person));
    }

    private void breaks(String part, boolean broken) {
        var error = new IllegalStateException("broken");
        switch (part) {
            case "platform" ->
                    (broken ? doThrow(error) : doNothing()).when(storage).noteErasure(any());
            case "ai" -> (broken ? doThrow(error) : doNothing()).when(ai).forget(any());
            case "auth" ->
                    (broken ? doThrow(error) : doNothing())
                            .when(auth)
                            .erase(any(), any(), any(), anyBoolean());
            default -> {
                String table = MIDDLE.get(part);
                jdbc.execute(
                        broken
                                ? "CREATE FUNCTION public.broken() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE 'broken'; END $$;"
                                        + " CREATE TRIGGER broken BEFORE DELETE OR UPDATE ON "
                                        + table
                                        + " FOR EACH ROW EXECUTE FUNCTION public.broken()"
                                : "DROP FUNCTION public.broken() CASCADE");
            }
        }
    }

    static Set<String> kept() {
        var kept = new TreeSet<String>();
        PersonalDataInventory.read()
                .forEach((place, fate) -> {
                    if (fate == Fate.KEEP) kept.add(place);
                });
        return kept;
    }

    Map<String, List<String>> rowsWithoutOrders(Map<String, List<String>> rows) {
        var left = new TreeMap<>(rows);
        left.keySet().removeIf(table -> table.startsWith("identity.account_erasure"));
        return left;
    }
}
