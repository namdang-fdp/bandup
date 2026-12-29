package com.bandup.modules.room.service;

import com.bandup.modules.room.entity.CallSeat;
import com.bandup.modules.room.entity.CallTrack;
import com.bandup.modules.room.entity.CallView;
import com.bandup.modules.room.enumType.CallEnd;

import java.time.Instant;
import java.util.Collection;
import java.util.UUID;

/**
 * Ends what somebody may no longer send or get. It is over at the provider too, whether their
 * browser helps or not.
 */
public interface CallExitService {
    void leave(CallSeat seat, CallEnd reason);

    /** Does nothing unless they are in the call of this room. */
    void leave(UUID roomId, UUID userId, CallEnd reason);

    /** Out of whatever call they are in. */
    void leave(UUID userId, CallEnd reason);

    void leaveAll(UUID roomId, CallEnd reason);

    void signOut(UUID userId, String cookie);

    /** Neither of the two gets anything from the other. */
    void separate(UUID a, UUID b);

    /** This viewer gets nothing from that person any more. */
    void hide(UUID viewerId, UUID senderId);

    /** Their microphone in an alley ends. They go on hearing the others. */
    void silence(UUID userId);

    void stop(Collection<CallTrack> tracks);

    void stopViews(Collection<CallView> views);

    /** Tells the provider what still has to end. Repeating it is fine. */
    void cut();

    /** Seats of people who may no longer call: switched off, or taken off the list. */
    void leaveClosed();

    /** Voices in an alley of people who walked away from each other. */
    void leaveBehind();

    /** Seats of pages that vanished. */
    void leaveSilent(Instant now);
}
