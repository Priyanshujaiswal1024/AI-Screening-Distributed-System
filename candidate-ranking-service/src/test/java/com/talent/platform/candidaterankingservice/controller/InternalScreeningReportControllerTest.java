package com.talent.platform.candidaterankingservice.controller;

import com.talent.platform.candidaterankingservice.model.ScreeningReport;
import com.talent.platform.candidaterankingservice.service.InternalScreeningReportService;
import com.talent.platform.candidaterankingservice.service.RankingService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class InternalScreeningReportControllerTest {

    @Mock
    private InternalScreeningReportService internalService;

    @Mock
    private RankingService rankingService;

    @Test
    void triggerScreening_calculatesScoreAndReturnsDto() {
        UUID jobId = UUID.randomUUID();
        UUID resumeId = UUID.randomUUID();
        ScreeningReport report = ScreeningReport.builder()
                .jobDescriptionId(jobId)
                .resumeId(resumeId)
                .matchScore(74.5)
                .strengths("Matched: Docker, AWS")
                .skillGaps("Kubernetes")
                .structuredSummary("Summary")
                .requirementsChecklist("[]")
                .build();

        when(rankingService.calculateAndStoreScore(jobId, resumeId)).thenReturn(report);

        var controller = new InternalScreeningReportController(internalService, rankingService);
        var resp = controller.triggerScreening(
                new InternalScreeningReportController.TriggerScreeningRequest(jobId, resumeId));

        assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(resp.getBody()).isNotNull();
        assertThat(resp.getBody().resumeId()).isEqualTo(resumeId);
        assertThat(resp.getBody().jobDescriptionId()).isEqualTo(jobId);
        assertThat(resp.getBody().matchScore()).isEqualTo(74.5);
        verify(rankingService).calculateAndStoreScore(jobId, resumeId);
    }

    @Test
    void triggerScreening_returnsBadRequestWhenIdsMissing() {
        var controller = new InternalScreeningReportController(internalService, rankingService);
        var resp = controller.triggerScreening(
                new InternalScreeningReportController.TriggerScreeningRequest(null, UUID.randomUUID()));

        assertThat(resp.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        verifyNoInteractions(rankingService);
    }
}

