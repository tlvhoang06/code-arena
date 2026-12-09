package com.codearena.modules.match.queue;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * Turns on Spring's {@code @Scheduled} support.
 *
 * <p>Deliberately unconditional: {@code app.matchmaking.scheduler.enabled=false} only removes the
 * {@link MatchmakingScheduler} bean, it must not switch off every other {@code @Scheduled} job of the
 * application (e.g. Ready Check timers, idle room cleanup). {@code @EnableScheduling} is idempotent, so
 * another module declaring it too is harmless.
 */
@Configuration
@EnableScheduling
public class MatchmakingSchedulingConfig {
}
