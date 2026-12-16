package com.codearena.modules.submission.service;

import com.codearena.modules.submission.domain.SubmissionRepository;
import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * In-process judge queue. The database holds the state, so unfinished work is picked up again after
 * a restart. Assumes a single backend instance.
 */
@Component
class JudgeDispatcher implements SmartInitializingSingleton {

    private static final Logger log = LoggerFactory.getLogger(JudgeDispatcher.class);

    private final JudgeWorker worker;
    private final SubmissionRepository repository;
    // Owned here rather than exposed as a bean, which would replace Spring Boot's default task executor.
    private final ExecutorService executor;

    JudgeDispatcher(JudgeWorker worker, SubmissionRepository repository,
                    @Value("${app.judge.workers:2}") int workers) {
        this.worker = worker;
        this.repository = repository;
        this.executor = Executors.newFixedThreadPool(workers);
    }

    /** Runs only after the submission is committed, so the worker is sure to see it. */
    @TransactionalEventListener
    void onQueued(SubmissionQueuedEvent event) {
        dispatch(event.submissionId());
    }

    /** Runs before the web server accepts requests. */
    @Override
    public void afterSingletonsInstantiated() {
        repository.requeueInterrupted();
        repository.findQueuedIds().forEach(this::dispatch);
    }

    @PreDestroy
    void shutdown() {
        executor.shutdownNow();
    }

    private void dispatch(Long submissionId) {
        executor.execute(() -> {
            try {
                worker.process(submissionId);
            } catch (RuntimeException ex) {
                log.error("Worker failed on submission {}; it will be retried after a restart", submissionId, ex);
            }
        });
    }
}
