package com.talent.platform.aiscreening.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;

import java.util.List;
import java.util.UUID;

@FeignClient(
        name = "candidate-ranking-service",
        path = "/internal",
        configuration = FeignClientConfig.class
)
public interface ScreeningReportClient {

    @GetMapping("/screening-reports/ranked")
    List<RankedCandidateDto> getRankedCandidates(
            @RequestParam("jobDescriptionId") UUID jobDescriptionId,
            @RequestParam("minScore") double minScore,
            @RequestParam("topN") int topN
    );

    @GetMapping("/screening-reports/score")
    RankedCandidateDto getCandidateScore(
            @RequestParam("resumeId") UUID resumeId,
            @RequestParam("jobDescriptionId") UUID jobDescriptionId
    );

    @GetMapping("/screening-reports/{resumeId}")
    ScreeningReportDto getScreeningReport(
            @PathVariable("resumeId") UUID resumeId,
            @RequestParam("jobDescriptionId") UUID jobDescriptionId
    );

    record RankedCandidateDto(
            UUID resumeId,
            String candidateName,
            String candidateEmail,
            double matchScore,
            double confidenceScore,
            int rank,
            String strengths,
            String skillGaps,
            String structuredSummary
    ) {}

    record ScreeningReportDto(
            UUID resumeId,
            UUID jobDescriptionId,
            double matchScore,
            String strengths,
            String skillGaps,
            String structuredSummary
    ) {}
}
