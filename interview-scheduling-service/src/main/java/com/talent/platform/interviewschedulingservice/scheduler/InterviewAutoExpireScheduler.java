package com.talent.platform.interviewschedulingservice.scheduler;

import com.talent.platform.interviewschedulingservice.model.Interview;
import com.talent.platform.interviewschedulingservice.repository.InterviewRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.*;

@Component
@RequiredArgsConstructor
@Slf4j
public class InterviewAutoExpireScheduler {

    private final InterviewRepository interviewRepository;
    private final KafkaTemplate<String, Object> kafkaTemplate;

    private static final int AUTO_EXPIRE_DAYS = 5;

    private static final int REMINDER_DAYS = 3;

    @Scheduled(fixedDelay = 43_200_000)
    public void checkPendingInterviews() {
        LocalDateTime now = LocalDateTime.now();

        LocalDateTime expiryCutoff = now.minusDays(AUTO_EXPIRE_DAYS);
        java.time.LocalDate today = java.time.LocalDate.now();
        List<Interview> expiredByCreated = interviewRepository
                .findByStatusAndCreatedAtBefore(Interview.InterviewStatus.PENDING, expiryCutoff);
        List<Interview> expiredByDate = interviewRepository
                .findByStatusAndInterviewDateBefore(Interview.InterviewStatus.PENDING, today);

        Set<Interview> allExpired = new HashSet<>();
        allExpired.addAll(expiredByCreated);
        allExpired.addAll(expiredByDate);

        for (Interview interview : allExpired) {
            try {
                interview.setStatus(Interview.InterviewStatus.NO_RESPONSE);
                interviewRepository.save(interview);

                log.info("[AutoExpire] Interview id={} candidate={} marked NO_RESPONSE (past date or > {} days)",
                        interview.getId(), interview.getCandidateEmail(), AUTO_EXPIRE_DAYS);

                publishNoResponseEvent(interview);

            } catch (Exception e) {
                log.error("[AutoExpire] Failed to expire interview id={}: {}", interview.getId(), e.getMessage());
            }
        }

        LocalDateTime reminderCutoff = now.minusDays(REMINDER_DAYS);
        List<Interview> needReminder = interviewRepository
                .findByStatusAndCreatedAtBefore(Interview.InterviewStatus.PENDING, reminderCutoff)
                .stream()

                .filter(i -> i.getCreatedAt().isAfter(expiryCutoff))
                .toList();

        for (Interview interview : needReminder) {
            try {
                log.info("[AutoReminder] Sending reminder to candidate={} for interview id={}",
                        interview.getCandidateEmail(), interview.getId());
                publishReminderEvent(interview);
            } catch (Exception e) {
                log.error("[AutoReminder] Failed to send reminder for interview id={}: {}", interview.getId(), e.getMessage());
            }
        }

        if (!allExpired.isEmpty() || !needReminder.isEmpty()) {
            log.info("[InterviewScheduler] Cycle done: {} expired, {} reminders sent", allExpired.size(), needReminder.size());
        }
    }

    private void publishNoResponseEvent(Interview interview) {
        Map<String, Object> event = new LinkedHashMap<>();
        event.put("eventType",       "INTERVIEW_NO_RESPONSE");
        event.put("interviewId",     interview.getId().toString());
        event.put("candidateName",   interview.getCandidateName());
        event.put("candidateEmail",  interview.getCandidateEmail());
        event.put("recruiterEmail",  interview.getRecruiterEmail());
        event.put("recruiterName",   interview.getRecruiterName());
        event.put("jobTitle",        interview.getJobTitle());
        event.put("interviewDate",   interview.getInterviewDate().toString());
        event.put("daysWaited",      AUTO_EXPIRE_DAYS);
        kafkaTemplate.send("interview-status-updated", interview.getId().toString(), event);
    }

    private void publishReminderEvent(Interview interview) {
        Map<String, Object> event = new LinkedHashMap<>();
        event.put("eventType",       "INTERVIEW_REMINDER");
        event.put("interviewId",     interview.getId().toString());
        event.put("candidateName",   interview.getCandidateName());
        event.put("candidateEmail",  interview.getCandidateEmail());
        event.put("recruiterEmail",  interview.getRecruiterEmail());
        event.put("jobTitle",        interview.getJobTitle());
        event.put("interviewDate",   interview.getInterviewDate().toString());
        event.put("interviewTime",   interview.getInterviewTime().toString());
        event.put("interviewMode",   interview.getInterviewMode().name());
        event.put("meetingLink",     interview.getMeetingLink());
        kafkaTemplate.send("interview-status-updated", interview.getId().toString(), event);
    }
}
