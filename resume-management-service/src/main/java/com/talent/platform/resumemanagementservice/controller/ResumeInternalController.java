package com.talent.platform.resumemanagementservice.controller;

import com.talent.platform.resumemanagementservice.dto.ResumeMetadataDto;
import com.talent.platform.resumemanagementservice.repository.ResumeRepository;
import com.talent.platform.resumemanagementservice.service.SagaOrchestrator;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/internal/resumes")
@RequiredArgsConstructor
@Slf4j
public class ResumeInternalController {

    private final ResumeRepository resumeRepository;
    private final SagaOrchestrator sagaOrchestrator;

    @GetMapping("/{resumeId}/metadata")
    public ResponseEntity<ResumeMetadataDto> getResumeMetadata(@PathVariable UUID resumeId) {
        return resumeRepository.findById(resumeId)
                .map(r -> ResponseEntity.ok(new ResumeMetadataDto(r.getCandidateName(), r.getCandidateEmail())))
                .orElse(ResponseEntity.notFound().build());
    }

    @PutMapping("/{resumeId}/status")
    public ResponseEntity<Void> updateResumeStatus(
            @PathVariable UUID resumeId, @RequestParam String status) {
        if (!List.of("UPLOADED", "PARSED", "SCREENED", "FAILED").contains(status)) {
            log.warn("[Internal] Rejected invalid status '{}' for resume {}", status, resumeId);
            return ResponseEntity.badRequest().build();
        }
        return resumeRepository.findById(resumeId)
                .map(resume -> {
                    resume.setStatus(status);
                    resumeRepository.save(resume);
                    log.info("[FIX] [Internal] Updated resume {} status → {}", resumeId, status);

                    try {
                        sagaOrchestrator.advanceSaga(resumeId, status);
                    } catch (Exception e) {
                        log.error("[FIX] [Internal] Failed to advance saga for resume={}: {}", resumeId, e.getMessage());
                    }

                    return ResponseEntity.ok().<Void>build();
                })
                .orElseGet(() -> {
                    log.warn("[Internal] Resume {} not found", resumeId);
                    return ResponseEntity.notFound().build();
                });
    }

    @GetMapping("/{resumeId}/candidate-info")
    public ResponseEntity<CandidateInfoDto> getCandidateInfo(@PathVariable UUID resumeId) {
        return resumeRepository.findById(resumeId)
                .map(r -> ResponseEntity.ok(new CandidateInfoDto(r.getId(), r.getCandidateName(), r.getCandidateEmail())))
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/search")
    public ResponseEntity<List<CandidateSearchDto>> searchCandidates(
            @RequestParam(defaultValue = "")    String skillKeyword,
            @RequestParam(defaultValue = "")    String candidateName,
            @RequestParam(defaultValue = "ALL") String status,
            @RequestParam(defaultValue = "20")  int limit) {

        int safeLimit = Math.min(Math.max(limit, 1), 50);
        String statusParam = "ALL".equalsIgnoreCase(status) ? null : status.toUpperCase();

        List<CandidateSearchDto> results = resumeRepository
                .searchCandidates(statusParam, candidateName, skillKeyword, false, PageRequest.of(0, safeLimit))
                .stream()
                .map(r -> new CandidateSearchDto(r.getId(), r.getCandidateName(),
                        r.getCandidateEmail(), r.getStatus(), r.getFileUrl()))
                .toList();

        log.info("[Internal] search → {} results", results.size());
        return ResponseEntity.ok(results);
    }

    @GetMapping("/search-by-query")
    public ResponseEntity<List<CandidateSearchDto>> searchByQuery(
            @RequestParam(value = "q", defaultValue = "") String query,
            @RequestParam(value = "recruiterId", required = false) UUID recruiterId,
            @RequestParam(value = "jobId", required = false) UUID jobId) {
        String safeQuery = query != null ? query.trim() : "";
        List<CandidateSearchDto> results = resumeRepository
                .searchByNameOrEmailScoped(safeQuery, recruiterId, jobId)
                .stream()
                .map(r -> new CandidateSearchDto(
                        r.getId(),
                        r.getCandidateName(),
                        r.getCandidateEmail(),
                        r.getStatus(),
                        r.getFileUrl()))
                .toList();

        log.info("[Internal] search-by-query q='{}' recruiterId={} jobId={} → {} results",
                safeQuery, recruiterId, jobId, results.size());
        return ResponseEntity.ok(results);
    }

    @GetMapping("/{resumeId}/chunks")
    public ResponseEntity<List<String>> getResumeChunks(@PathVariable UUID resumeId) {
        log.warn("[Internal] /chunks called for resume {} — returns empty; use ai-screening-service", resumeId);
        return ResponseEntity.ok(List.of());
    }

    @GetMapping("/{resumeId}/name")
    public ResponseEntity<String> getCandidateName(@PathVariable UUID resumeId) {
        return resumeRepository.findById(resumeId)
                .map(r -> ResponseEntity.ok(r.getCandidateName()))
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/{resumeId}/email")
    public ResponseEntity<String> getCandidateEmail(@PathVariable UUID resumeId) {
        return resumeRepository.findById(resumeId)
                .map(r -> ResponseEntity.ok(r.getCandidateEmail()))
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/{resumeId}/skills")
    public ResponseEntity<String> getCandidateSkills(@PathVariable UUID resumeId) {
        return resumeRepository.findById(resumeId)
                .map(r -> ResponseEntity.ok(r.getSkills()))
                .orElse(ResponseEntity.notFound().build());
    }

    public record CandidateInfoDto(UUID resumeId, String candidateName, String candidateEmail) {}
    public record CandidateSearchDto(UUID resumeId, String candidateName,
                                     String candidateEmail, String status, String fileUrl) {}
}
