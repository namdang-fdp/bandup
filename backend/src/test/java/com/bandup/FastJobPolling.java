package com.bandup;

import org.jobrunr.server.BackgroundJobServer;
import org.jobrunr.server.tasks.steward.OnboardNewWorkTask;
import org.jobrunr.storage.StorageException;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.SmartLifecycle;
import org.springframework.context.annotation.Bean;

import java.time.Duration;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

/**
 * Starts queued jobs within a moment in tests. JobRunr refuses to poll an SQL store more often than
 * every five seconds, but it also looks for work whenever a worker becomes free. This does the same
 * look on a short timer, next to the normal poll. Both lock the rows they take, so no job starts
 * twice. Retries, recurring jobs and orphans keep the pace of the normal poll.
 */
@TestConfiguration(proxyBeanMethods = false)
public class FastJobPolling {
    private static final Duration INTERVAL = Duration.ofMillis(200);

    /** Does nothing in a context that runs without a job server. */
    @Bean
    SmartLifecycle fastJobPoller(ObjectProvider<BackgroundJobServer> servers) {
        return new Poller(servers.getIfAvailable());
    }

    private static final class Poller implements SmartLifecycle {
        private final BackgroundJobServer server;
        private ScheduledExecutorService timer;

        Poller(BackgroundJobServer server) {
            this.server = server;
        }

        @Override
        public synchronized void start() {
            if (server == null || timer != null) return;
            OnboardNewWorkTask work = new OnboardNewWorkTask(server);
            timer =
                    Executors.newSingleThreadScheduledExecutor(
                            Thread.ofPlatform().daemon().name("fast-job-polling").factory());
            timer.scheduleWithFixedDelay(
                    () -> look(work), 0, INTERVAL.toMillis(), TimeUnit.MILLISECONDS);
        }

        private void look(OnboardNewWorkTask work) {
            // The server starts after the context and announces itself first.
            if (!server.isRunning() || server.isNotReadyToProcessJobs()) return;
            try {
                work.runTaskThreadSafe();
            } catch (StorageException _) {
                // The normal poll reports a broken store. An exception here would end the timer.
            }
        }

        /** Runs before the server stops, so no job is taken that nobody will run. */
        @Override
        public synchronized void stop() {
            if (timer == null) return;
            timer.close();
            timer = null;
        }

        @Override
        public synchronized boolean isRunning() {
            return timer != null;
        }
    }
}
