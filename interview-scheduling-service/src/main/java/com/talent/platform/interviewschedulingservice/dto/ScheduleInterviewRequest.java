package com.talent.platform.interviewschedulingservice.dto;

import com.talent.platform.interviewschedulingservice.model.Interview;
import lombok.Data;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.UUID;

@Data
public class ScheduleInterviewRequest {

    private String candidateEmail;
    private String candidateName;

    private String jobTitle;
    private String companyName;

    private UUID resumeId;
    private UUID jobId;

    private LocalDate interviewDate;
    private LocalTime interviewTime;
    private Interview.InterviewMode interviewMode;

    private String meetingLink;
    private String notes;
}
