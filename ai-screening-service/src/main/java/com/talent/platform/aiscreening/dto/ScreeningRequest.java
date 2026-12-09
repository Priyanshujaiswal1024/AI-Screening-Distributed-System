package com.talent.platform.aiscreening.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.UUID;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ScreeningRequest {
    private String resumeText;
    private String jobDescription;
    private UUID resumeId;
    private UUID jobId;
    private List<String> jobSkills;

    public ScreeningRequest(String resumeText, String jobDescription) {
        this.resumeText = resumeText;
        this.jobDescription = jobDescription;
    }

    public ScreeningRequest(UUID resumeId, UUID jobId, String jobDescription, List<String> jobSkills) {
        this.resumeId = resumeId;
        this.jobId = jobId;
        this.jobDescription = jobDescription;
        this.jobSkills = jobSkills;
    }
}
