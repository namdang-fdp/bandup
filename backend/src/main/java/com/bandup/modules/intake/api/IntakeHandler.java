package com.bandup.modules.intake.api;

import com.bandup.modules.intake.api.dto.IntakeActor;
import com.bandup.modules.intake.api.dto.IntakeCheck;
import com.bandup.modules.intake.api.dto.IntakeContent;
import com.bandup.modules.intake.api.dto.IntakeFinding;
import com.bandup.modules.intake.api.dto.IntakeUpload;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * One type of content the gate accepts. The module that owns the content implements it as a bean
 * (ADR-016); {@code intake} never learns what the content is.
 *
 * <p>Refuse bad data with an {@code ApiException}: the item is rejected with its code. Any other
 * exception counts as temporary and the item is tried again.
 */
public interface IntakeHandler<T> {
    /** For example {@code TEST}. */
    String type();

    /** The shape of one item. The JSON Schema and the validation come from this class. */
    Class<T> dataType();

    T example();

    /** What the sender must hold when the package arrives, for example {@code content:write}. */
    String sendPermission();

    /**
     * Whether only a bulk token may send it. Only administrators have one, and they made it with
     * their second factor, so this is how a type is kept to them: what ADMIN grants does not reach
     * a token.
     */
    default boolean bulkOnly() {
        return false;
    }

    /** What a reviewer must hold to see its packages and return items. */
    default String reviewPermission() {
        return "content:review";
    }

    /** What a reviewer must hold to publish or take down, for example {@code content:publish}. */
    String publishPermission();

    /** Free checks. One list of findings for each item, in the order given. Stores nothing. */
    List<List<IntakeFinding>> check(IntakeCheck check, List<T> items);

    /**
     * Makes a private draft. Does nothing when the item already has one.
     *
     * @param limited whether the limits of an ordinary person apply
     */
    void create(UUID senderId, boolean limited, UUID itemId, T data);

    /**
     * Asks for a review. Does nothing when the draft is already in review or published.
     *
     * @param limited as for {@link #create}
     */
    void submit(UUID senderId, boolean limited, UUID itemId);

    /** What each item is now. An item whose content was deleted is not in the map. */
    Map<UUID, IntakeContent> contents(Collection<UUID> itemIds);

    /**
     * What the machine would add today about content in review that it had nothing to say about,
     * such as a copy that was published since. Asked before a whole package is published.
     */
    List<IntakeFinding> recheck(UUID itemId);

    /**
     * @param revision what the reviewer saw, so content sent again since is refused
     */
    void publish(IntakeActor actor, UUID packageId, UUID itemId, UUID revision);

    void giveBack(IntakeActor actor, UUID packageId, UUID itemId, UUID revision, String note);

    /** Takes down what learners see now, a newer version included. */
    void retract(IntakeActor actor, UUID packageId, UUID itemId, String note);

    /**
     * A place for one file of an item.
     *
     * @param bulk whether the sender may send large amounts
     */
    IntakeUpload upload(UUID senderId, boolean bulk, String kind, String contentType);
}
