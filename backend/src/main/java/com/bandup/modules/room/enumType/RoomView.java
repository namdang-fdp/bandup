package com.bandup.modules.room.enumType;

/** Which rooms a learner asks for. */
public enum RoomView {
    MINE,
    INVITED,
    /** Public rooms and those of friends, without the ones they are in. */
    DISCOVER
}
