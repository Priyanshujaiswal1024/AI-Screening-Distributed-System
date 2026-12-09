package com.talent.platform.chat.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;

import java.util.Map;

@FeignClient(name = "candidate-ranking-service", path = "/internal")
public interface ScreeningServiceClient {

    @GetMapping("/screening-reports/ranked")
    String getRankings(
            @RequestParam("jobDescriptionId") String jobId,
            @RequestParam("minScore") double minScore,
            @RequestParam("topN") int topN
    );

    @GetMapping("/screening-reports/{resumeId}")
    String getCandidateReport(
            @PathVariable("resumeId") String resumeId,
            @RequestParam("jobDescriptionId") String jobId
    );

    @PostMapping("/screening-reports/screen")
    String triggerScreening(@RequestBody Map<String, String> request);
}
