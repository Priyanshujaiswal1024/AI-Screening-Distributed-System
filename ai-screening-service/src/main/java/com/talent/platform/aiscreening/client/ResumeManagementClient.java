package com.talent.platform.aiscreening.client;

import com.talent.platform.aiscreening.dto.ResumeMetadataDto;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestParam;

import java.util.List;
import java.util.UUID;

@FeignClient(
        name = "resume-management-service",
        path = "/internal",
        configuration = FeignClientConfig.class,
        fallbackFactory = ResumeManagementClientFallbackFactory.class
)
public interface ResumeManagementClient {

    @GetMapping("/resumes/{resumeId}/metadata")
    ResumeMetadataDto getResumeMetadata(@PathVariable("resumeId") UUID resumeId);

    @PutMapping("/resumes/{resumeId}/status")
    void updateResumeStatus(
            @PathVariable("resumeId") UUID resumeId,
            @RequestParam("status") String status
    );

    @GetMapping("/resumes/search")
    List<CandidateSearchDto> searchCandidates(
            @RequestParam(value = "skillKeyword",   defaultValue = "") String skillKeyword,
            @RequestParam(value = "candidateName",  defaultValue = "") String candidateName,
            @RequestParam(value = "status",         defaultValue = "ALL") String status,
            @RequestParam(value = "limit",          defaultValue = "20") int limit
    );

    @GetMapping("/resumes/{resumeId}/candidate-info")
    CandidateInfoDto getCandidateInfo(@PathVariable("resumeId") UUID resumeId);

    record CandidateSearchDto(
            java.util.UUID resumeId,
            String candidateName,
            String candidateEmail,
            String status,
            String fileUrl
    ) {}

    record CandidateInfoDto(
            java.util.UUID resumeId,
            String candidateName,
            String candidateEmail
    ) {}
}
