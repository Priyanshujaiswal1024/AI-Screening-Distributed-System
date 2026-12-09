//package com.talent.platform.chat.service;
//
//import com.talent.platform.chat.client.JobServiceClient;
//import com.talent.platform.chat.client.ResumeServiceClient;
//import com.talent.platform.chat.client.ScreeningServiceClient;
//import org.junit.jupiter.api.AfterEach;
//import org.junit.jupiter.api.Test;
//import org.junit.jupiter.api.extension.ExtendWith;
//import org.mockito.Mock;
//import org.mockito.junit.jupiter.MockitoExtension;
//
//import java.util.Map;
//import java.util.UUID;
//
//import static org.assertj.core.api.Assertions.assertThat;
//import static org.mockito.ArgumentMatchers.any;
//import static org.mockito.Mockito.*;
//
//@ExtendWith(MockitoExtension.class)
//class RecruiterAssistantToolsTest {
//
//    @Mock
//    private ResumeServiceClient resumeServiceClient;
//
//    @Mock
//    private ScreeningServiceClient screeningServiceClient;
//
//    @Mock
//    private JobServiceClient jobServiceClient;
//
//    @AfterEach
//    void cleanup() {
//        ChatContextHolder.clear();
//    }
//
//    @Test
//    void screenCandidateForJob_returnsExistingReportWithoutTriggeringRescreen() {
//        UUID recId = UUID.randomUUID();
//        UUID jobId = UUID.randomUUID();
//        UUID resumeId = UUID.randomUUID();
//        ChatContextHolder.set(jobId, resumeId, recId);
//
//        when(resumeServiceClient.searchCandidates("", recId.toString(), null))
//                .thenReturn("[{\"resumeId\":\"" + resumeId + "\"}]");
//        when(jobServiceClient.getAllJobs(recId.toString()))
//                .thenReturn("[{\"id\":\"" + jobId + "\",\"title\":\"HR Executive\"}]");
//        when(screeningServiceClient.getCandidateReport(resumeId.toString(), jobId.toString()))
//                .thenReturn("{\"resumeId\":\"" + resumeId + "\",\"matchScore\":87.6}");
//
//        RecruiterAssistantTools tools = new RecruiterAssistantTools(
//                resumeServiceClient, screeningServiceClient, jobServiceClient);
//        String out = tools.screenCandidateForJob(null, null);
//
//        assertThat(out).contains("EXISTING SCREENING REPORT").contains("87.6");
//        verify(screeningServiceClient, never()).triggerScreening(any());
//    }
//
//    @Test
//    void screenCandidateForJob_triggersCalculationWhenMissingForSelectedJob() {
//        UUID recId = UUID.randomUUID();
//        UUID devOpsJobId = UUID.randomUUID();
//        UUID ananyaResumeId = UUID.randomUUID();
//        ChatContextHolder.set(devOpsJobId, ananyaResumeId, recId);
//
//        when(resumeServiceClient.searchCandidates("", recId.toString(), null))
//                .thenReturn("[{\"resumeId\":\"" + ananyaResumeId + "\"}]");
//        when(jobServiceClient.getAllJobs(recId.toString()))
//                .thenReturn("[{\"id\":\"" + devOpsJobId + "\",\"title\":\"DevOps Engineer\"}]");
//        when(screeningServiceClient.getCandidateReport(ananyaResumeId.toString(), devOpsJobId.toString()))
//                .thenReturn(null);
//        when(screeningServiceClient.triggerScreening(Map.of(
//                "jobDescriptionId", devOpsJobId.toString(),
//                "resumeId", ananyaResumeId.toString())))
//                .thenReturn("{\"resumeId\":\"" + ananyaResumeId + "\",\"matchScore\":14.2,\"skillGaps\":\"AWS, Docker, Kubernetes\"}");
//
//        RecruiterAssistantTools tools = new RecruiterAssistantTools(
//                resumeServiceClient, screeningServiceClient, jobServiceClient);
//        String out = tools.screenCandidateForJob(null, "DevOps Engineer");
//
//        assertThat(out).contains("NEWLY CALCULATED SCREENING REPORT").contains("14.2").contains("Docker");
//        verify(screeningServiceClient).triggerScreening(Map.of(
//                "jobDescriptionId", devOpsJobId.toString(),
//                "resumeId", ananyaResumeId.toString()));
//    }
//
//    @Test
//    void screenCandidateForJob_blocksCrossTenantAccess() {
//        UUID recId = UUID.randomUUID();
//        UUID foreignJobId = UUID.randomUUID();
//        UUID resumeId = UUID.randomUUID();
//        ChatContextHolder.set(foreignJobId, resumeId, recId);
//
//        when(resumeServiceClient.searchCandidates("", recId.toString(), null))
//                .thenReturn("[{\"resumeId\":\"" + resumeId + "\"}]");
//        when(jobServiceClient.getAllJobs(recId.toString()))
//                .thenReturn("[]");
//
//        RecruiterAssistantTools tools = new RecruiterAssistantTools(
//                resumeServiceClient, screeningServiceClient, jobServiceClient);
//        String out = tools.screenCandidateForJob(resumeId.toString(), foreignJobId.toString());
//
//        assertThat(out).contains("Access denied");
//        verify(screeningServiceClient, never()).triggerScreening(any());
//    }
//
//    @Test
//    void queryRouter_routesCrossJobEvaluationPromptsToToolCallEvenWithActiveResume() {
//        QueryRouterService router = new QueryRouterService();
//        assertThat(router.route("evaluate Ananya against DevOps Engineer", true))
//                .isEqualTo(QueryRouterService.QueryRoute.TOOL_CALL);
//        assertThat(router.route("so according to you how much score does Ananya have", true))
//                .isEqualTo(QueryRouterService.QueryRoute.TOOL_CALL);
//    }
//}
