package com.talent.platform.candidaterankingservice.dto;

import java.util.UUID;

public class InternalScreeningDtos {

    public record RankedCandidateDto(
            UUID resumeId,
            String candidateName,
            String candidateEmail,
            double matchScore,
            double confidenceScore,
            int rank,
            String strengths,
            String skillGaps,
            String structuredSummary,
            String requirementsChecklist
    ) {}

    public record ScreeningReportDto(
            UUID resumeId,
            UUID jobDescriptionId,
            double matchScore,
            String strengths,
            String skillGaps,
            String structuredSummary,
            String requirementsChecklist
    ) {}
}
