package com.bandup.modules.intake.api;

import java.util.UUID;
import java.util.function.UnaryOperator;

/** For modules that offer changes of their own to what somebody sent. */
public interface IntakeItemApi {
    /**
     * Changes one item under the rules of the gate: it belongs to the sender, is not published and
     * passes the checks. Refuses with an {@code ApiException}.
     *
     * @param bulk whether the sender may send large amounts
     * @param type the class of the data; an item of another type is refused
     * @param change gets what the content is now. It may run again when somebody else changed the
     *     content at the same time. Giving back the same content changes nothing
     */
    <T> void change(
            UUID senderId, boolean bulk, UUID itemId, Class<T> type, UnaryOperator<T> change);
}
