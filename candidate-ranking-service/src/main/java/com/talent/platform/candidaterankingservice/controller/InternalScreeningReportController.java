package com.talent.platform.candidaterankingservice.controller;

import com.talent.platform.candidaterankingservice.dto.InternalScreeningDtos.RankedCandidateDto;
import com.talent.platform.candidaterankingservice.dto.InternalScreeningDtos.ScreeningReportDto;
import com.talent.platform.candidaterankingservice.model.ScreeningReport;
import com.talent.platform.candidaterankingservice.service.InternalScreeningReportService;
import com.talent.platform.candidaterankingservice.service.RankingService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/internal/screening-reports")
@RequiredArgsConstructor
public class InternalScreeningReportController {

    private final InternalScreeningReportService service;
    private final RankingService rankingService;

    @GetMapping("/ranked")
    public ResponseEntity<List<RankedCandidateDto>> getRankedCandidates(
            @RequestParam UUID   jobDescriptionId,
            @RequestParam double minScore,
            @RequestParam int    topN) {
        return ResponseEntity.ok(service.getRankedCandidates(jobDescriptionId, minScore, topN));
    }

    @GetMapping("/score")
    public ResponseEntity<RankedCandidateDto> getCandidateScore(
            @RequestParam UUID resumeId,
            @RequestParam UUID jobDescriptionId) {
        return ResponseEntity.ok(service.getCandidateScore(resumeId, jobDescriptionId));
    }

    @GetMapping("/{resumeId}")
    public ResponseEntity<ScreeningReportDto> getScreeningReport(
            @PathVariable UUID resumeId,
            @RequestParam UUID jobDescriptionId) {
        return ResponseEntity.ok(service.getScreeningReport(resumeId, jobDescriptionId));
    }

    @PostMapping("/screen")
    public ResponseEntity<ScreeningReportDto> triggerScreening(
            @RequestBody(required = false) TriggerScreeningRequest request) {
        if (request == null || request.jobDescriptionId() == null || request.resumeId() == null) {
            return ResponseEntity.badRequest().build();
        }
        ScreeningReport report = rankingService.calculateAndStoreScore(
                request.jobDescriptionId(), request.resumeId());
        return ResponseEntity.ok(new ScreeningReportDto(
                report.getResumeId(),
                report.getJobDescriptionId(),
                report.getMatchScore(),
                report.getStrengths(),
                report.getSkillGaps(),
                report.getStructuredSummary(),
                report.getRequirementsChecklist()
        ));
    }

    public record TriggerScreeningRequest(UUID jobDescriptionId, UUID resumeId) {}
}
