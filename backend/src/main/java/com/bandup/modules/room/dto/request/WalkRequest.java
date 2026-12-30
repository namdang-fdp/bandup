package com.bandup.modules.room.dto.request;

import com.bandup.modules.room.enumType.AlleyPlace;

/**
 * Where a page says its learner is. Whose page it is comes from the socket, never from here.
 *
 * @param face where they look, in radians
 * @param pace how much the legs swing, from 0 to 1
 * @param air how high they jump
 */
public record WalkRequest(
        AlleyPlace place, double x, double z, double face, double pace, double air, boolean seat) {}
