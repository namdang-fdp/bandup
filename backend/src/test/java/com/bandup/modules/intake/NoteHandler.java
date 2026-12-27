package com.bandup.modules.intake;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;
import com.bandup.modules.intake.api.IntakeHandler;
import com.bandup.modules.intake.api.dto.IntakeActor;
import com.bandup.modules.intake.api.dto.IntakeCheck;
import com.bandup.modules.intake.api.dto.IntakeContent;
import com.bandup.modules.intake.api.dto.IntakeFinding;
import com.bandup.modules.intake.api.dto.IntakeUpload;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.stream.Collectors;

/**
 * A type of content that exists only in tests, kept in memory. It proves that a new type needs no
 * change in the module. What a note says decides what goes wrong with it.
 */
@Component
public class NoteHandler implements IntakeHandler<NoteHandler.Note> {
    static final String REFUSED = "refused";
    static final String DOUBTFUL = "doubtful";
    static final String FULL = "no room";

    /** Fails once, after the note was made, like a job that is killed there. */
    static final String KILLED = "killed";

    /** What was published somewhere else since the package arrived. */
    static final Set<String> COPIED = ConcurrentHashMap.newKeySet();

    /** Publishing waits for this one, so a test can look while it runs. */
    static volatile CountDownLatch gate = new CountDownLatch(0);

    static volatile String reviewPermission = "content:review";

    record Note(@NotBlank @Size(max = 100_000) String text, Integer number) {}

    record Stored(UUID senderId, boolean limited, IntakeContent content) {}

    static final Map<UUID, Stored> NOTES = new ConcurrentHashMap<>();
    static final Map<UUID, Integer> TRIES = new ConcurrentHashMap<>();

    @Override
    public String type() {
        return "NOTE";
    }

    @Override
    public Class<Note> dataType() {
        return Note.class;
    }

    @Override
    public Note example() {
        return new Note("Hello", 1);
    }

    @Override
    public String sendPermission() {
        return "content:write";
    }

    @Override
    public String reviewPermission() {
        return reviewPermission;
    }

    @Override
    public String publishPermission() {
        return "content:publish";
    }

    @Override
    public List<List<IntakeFinding>> check(IntakeCheck check, List<Note> items) {
        return items.stream()
                .map(note ->
                        switch (note.text()) {
                            case REFUSED -> List.of(finding(true, "BAD_NOTE"));
                            case DOUBTFUL -> List.of(finding(false, "ODD_NOTE"));
                            default -> List.<IntakeFinding>of();
                        })
                .toList();
    }

    private static IntakeFinding finding(boolean blocking, String code) {
        return new IntakeFinding(blocking, code, null, null, null, null, null);
    }

    @Override
    public void create(UUID senderId, boolean limited, UUID itemId, Note data) {
        if (data.text().equals(FULL)) throw new ApiException(CommonError.FORBIDDEN, null);
        NOTES.computeIfAbsent(
                itemId,
                id ->
                        new Stored(
                                senderId,
                                limited,
                                new IntakeContent(
                                        UUID.randomUUID(), data.text(), "DRAFT", null, 0)));
        if (TRIES.merge(itemId, 1, Integer::sum) == 1 && data.text().equals(KILLED))
            throw new IllegalStateException("killed");
    }

    static void change(UUID itemId, String state, UUID revision, int more) {
        NOTES.computeIfPresent(
                itemId,
                (id, old) ->
                        new Stored(
                                old.senderId(),
                                old.limited(),
                                new IntakeContent(
                                        old.content().contentId(),
                                        old.content().title(),
                                        state,
                                        revision,
                                        old.content().version() + more)));
    }

    @Override
    public void submit(UUID senderId, boolean limited, UUID itemId) {
        if (NOTES.get(itemId).content().state().equals("DRAFT"))
            change(itemId, "IN_REVIEW", UUID.randomUUID(), 0);
    }

    @Override
    public Map<UUID, IntakeContent> contents(Collection<UUID> itemIds) {
        return itemIds.stream()
                .filter(NOTES::containsKey)
                .collect(Collectors.toMap(id -> id, id -> NOTES.get(id).content()));
    }

    @Override
    public List<IntakeFinding> recheck(UUID itemId) {
        String text = NOTES.get(itemId).content().title();
        return COPIED.contains(text) ? List.of(finding(false, "DUPLICATE")) : List.of();
    }

    @Override
    public void publish(IntakeActor actor, UUID packageId, UUID itemId, UUID revision) {
        try {
            gate.await();
        } catch (InterruptedException e) {
            throw new IllegalStateException(e);
        }
        decide(actor, itemId, revision, "PUBLISHED");
    }

    @Override
    public void giveBack(
            IntakeActor actor, UUID packageId, UUID itemId, UUID revision, String note) {
        decide(actor, itemId, revision, "DRAFT");
    }

    private static void decide(IntakeActor actor, UUID itemId, UUID revision, String state) {
        var note = NOTES.get(itemId);
        if (!actor.ownAllowed() && note.senderId().equals(actor.id()))
            throw new ApiException(CommonError.FORBIDDEN, null);
        if (!revision.equals(note.content().revision()))
            throw new ApiException(CommonError.NOT_FOUND, null);
        change(itemId, state, null, 0);
    }

    @Override
    public void retract(IntakeActor actor, UUID packageId, UUID itemId, String note) {
        if (NOTES.get(itemId).content().state().equals("PUBLISHED"))
            change(itemId, "ARCHIVED", null, 0);
    }

    @Override
    public IntakeUpload upload(UUID senderId, boolean bulk, String kind, String contentType) {
        return new IntakeUpload("tmp/note", "http://localhost", Map.of(), Instant.now());
    }
}
