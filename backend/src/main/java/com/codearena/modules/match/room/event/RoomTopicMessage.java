package com.codearena.modules.match.room.event;

/**
 * A message for {@code /topic/room/{roomCode}}. Published with Spring's {@code ApplicationEventPublisher}; when
 * published inside a transaction it is only pushed after commit, so clients never hear about a lobby change that
 * was rolled back.
 *
 * @param type event type of the STOMP envelope ({@code PLAYER_JOINED}, {@code ROOM_MATCH_STARTED}, ...)
 * @param data payload, one of {@code RoomTopicPayloads} (or a ready/consent response record)
 */
public record RoomTopicMessage(String roomCode, String type, Object data) {
}
