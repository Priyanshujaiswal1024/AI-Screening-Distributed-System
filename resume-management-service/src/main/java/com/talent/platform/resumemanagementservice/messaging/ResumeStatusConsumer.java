package com.talent.platform.resumemanagementservice.messaging;

import com.talent.platform.resumemanagementservice.repository.ResumeRepository;
import com.talent.platform.resumemanagementservice.service.SagaOrchestrator;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.annotation.RetryableTopic;
import org.springframework.retry.annotation.Backoff;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@Component
@RequiredArgsConstructor
@Slf4j
public class ResumeStatusConsumer {

    private final ResumeRepository resumeRepository;
    private final SagaOrchestrator sagaOrchestrator;

    private static final List<String> ALLOWED_STATUSES =
            List.of("UPLOADED", "PARSED", "SCREENED", "FAILED");

    @RetryableTopic(
            attempts = "3",
            backoff = @Backoff(delay = 2000, multiplier = 2.0),
            dltTopicSuffix = "-dlt"
    )
    @KafkaListener(topics = "resume-status-updated", groupId = "resume-management-group")
    public void onResumeStatusUpdated(Map<String, Object> event) {

        Object resumeIdObj = event.get("resumeId");
        Object statusObj   = event.get("status");

        if (resumeIdObj == null || statusObj == null) {
            log.warn("[ResumeStatusConsumer] Received malformed event (missing resumeId or status): {}", event);
            return;
        }

        String resumeIdStr = resumeIdObj.toString();
        String status      = statusObj.toString().toUpperCase();

        log.info("[ResumeStatusConsumer] Received: resumeId={} status={}", resumeIdStr, status);

        if (!ALLOWED_STATUSES.contains(status)) {
            log.warn("[ResumeStatusConsumer] Rejected unknown status '{}' for resume {}", status, resumeIdStr);
            return;
        }

        try {
            UUID resumeId = UUID.fromString(resumeIdStr);
            resumeRepository.findById(resumeId).ifPresentOrElse(
                    resume -> {
                        if (status.equals(resume.getStatus())) {
                            log.info("[ResumeStatusConsumer] Status already '{}' — skipping (idempotent)", status);
                            return;
                        }
                        resume.setStatus(status);
                        resumeRepository.save(resume);
                        log.info("[ResumeStatusConsumer] Updated resume {} → {}", resumeId, status);

                        sagaOrchestrator.advanceSaga(resumeId, status);
                    },
                    () -> log.warn("[ResumeStatusConsumer] Resume {} not found in DB", resumeId)
            );
        } catch (IllegalArgumentException e) {
            log.error("[ResumeStatusConsumer] Invalid UUID '{}': {}", resumeIdStr, e.getMessage());

        }
    }
}
