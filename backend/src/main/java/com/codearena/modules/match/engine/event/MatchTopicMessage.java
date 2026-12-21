package com.codearena.modules.match.engine.event;

/**
 * A message for {@code /topic/match/{matchId}}. Published with Spring's {@code ApplicationEventPublisher};
 * when published inside a transaction it is only pushed after commit, so clients never hear about a change
 * that was rolled back.
 *
 * @param type event type of the STOMP envelope ({@code MATCH_STARTED}, {@code MATCH_FINISHED}, ...)
 * @param data payload, one of {@code MatchTopicPayloads}
 */
public record MatchTopicMessage(long matchId, String type, Object data) {
}
