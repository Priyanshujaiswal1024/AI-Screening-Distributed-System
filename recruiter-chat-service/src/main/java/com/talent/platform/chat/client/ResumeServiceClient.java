package com.talent.platform.chat.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;

@FeignClient(name = "resume-management-service", path = "/internal")
public interface ResumeServiceClient {

    @GetMapping("/resumes/search-by-query")
    String searchCandidates(
            @RequestParam("q") String query,
            @RequestParam(value = "recruiterId", required = false) String recruiterId,
            @RequestParam(value = "jobId", required = false) String jobId);

    default String searchCandidates(String query) {
        return searchCandidates(query, null, null);
    }

    @GetMapping("/resumes/{resumeId}/name")
    String getCandidateName(@PathVariable("resumeId") String resumeId);

    @GetMapping("/resumes/{resumeId}/email")
    String getCandidateEmail(@PathVariable("resumeId") String resumeId);
}
