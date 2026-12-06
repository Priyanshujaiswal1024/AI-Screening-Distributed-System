package com.talent.platform.candidaterankingservice.model;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "screening_reports", uniqueConstraints = {
        @UniqueConstraint(columnNames = {"resume_id", "job_description_id"})
})
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ScreeningReport {

    @Id
    @GeneratedValue(strategy = GenerationType.AUTO)
    private UUID id;

    @Column(name = "candidate_name")
    private String candidateName;

    @Column(name = "candidate_email")
    private String candidateEmail;

    @Column(name = "resume_id", nullable = false)
    private UUID resumeId;

    @Column(name = "job_description_id", nullable = false)
    private UUID jobDescriptionId;

    @Builder.Default
    @Column(name = "match_score", nullable = false)
    private Double matchScore = 0.0;

    @Column(columnDefinition = "TEXT")
    private String strengths;

    @Column(name = "skill_gaps", columnDefinition = "TEXT")
    private String skillGaps;

    @Column(name = "structured_summary", columnDefinition = "TEXT")
    private String structuredSummary;

    @Column(name = "requirements_checklist", columnDefinition = "TEXT")
    private String requirementsChecklist;

    @Builder.Default
    @Column(name = "confidence_score")
    private Double confidenceScore = 0.0;

    @Builder.Default
    @Column(name = "semantic_score")
    private Double semanticScore = 0.0;

    @Builder.Default
    @Column(name = "ai_screened")
    private Boolean aiScreened = false;

    @Builder.Default
    @Transient
    private Integer candidateRank = 0;

    public boolean isAiScreened() {
        return aiScreened != null && aiScreened;
    }

    public double getMatchScore() {
        return matchScore != null ? matchScore : 0.0;
    }

    public double getConfidenceScore() {
        return confidenceScore != null ? confidenceScore : 0.0;
    }

    public double getSemanticScore() {
        return semanticScore != null ? semanticScore : 0.0;
    }

    public int getCandidateRank() {
        return candidateRank != null ? candidateRank : 0;
    }

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }
}
