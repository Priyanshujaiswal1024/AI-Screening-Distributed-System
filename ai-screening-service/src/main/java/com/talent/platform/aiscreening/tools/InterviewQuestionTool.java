package com.talent.platform.aiscreening.tools;

import com.talent.platform.aiscreening.client.JobDescriptionClient;
import com.talent.platform.aiscreening.client.ResumeManagementClient;
import com.talent.platform.aiscreening.client.ScreeningReportClient;
import com.talent.platform.aiscreening.tools.dto.ToolDtos;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.tool.annotation.Tool;
import org.springframework.ai.tool.annotation.ToolParam;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Component
@RequiredArgsConstructor
@Slf4j
public class InterviewQuestionTool {

    private final ResumeManagementClient resumeManagementClient;
    private final JobDescriptionClient   jobDescriptionClient;
    private final ScreeningReportClient  screeningReportClient;

    private final ChatClient chatClient;

    @Tool(description = """
            Generate targeted interview questions for a specific candidate and job.
            Use this when the recruiter asks to create interview questions, prepare for an interview,
            or generate questions based on a candidate's profile.
            Requires resume ID and job description ID.
            Returns 5-10 questions with expected answers and difficulty levels.
            """)
    public ToolDtos.InterviewQuestionSet generateInterviewQuestions(
            @ToolParam(description = "The resume UUID of the candidate") String resumeId,
            @ToolParam(description = "The job description UUID") String jobDescriptionId,
            @ToolParam(description = "Number of questions to generate (3-10)") int questionCount,
            @ToolParam(description = "Focus area: TECHNICAL, BEHAVIORAL, MIXED") String focusArea
    ) {
        log.info("[InterviewQuestionTool] resumeId='{}' jobId='{}' count={} focus={}",
                resumeId, jobDescriptionId, questionCount, focusArea);

        int safeCount = Math.min(Math.max(questionCount, 3), 10);

        try {
            UUID rId = UUID.fromString(resumeId.trim());
            UUID jId = UUID.fromString(jobDescriptionId.trim());

            ResumeManagementClient.CandidateInfoDto candidateInfo =
                    resumeManagementClient.getCandidateInfo(rId);
            String candidateName = candidateInfo.candidateName();

            JobDescriptionClient.JobDetailsDto jobDetails =
                    jobDescriptionClient.getJobDetails(jId);
            String jobTitle  = jobDetails.title();
            String jobSkills = String.join(", ", jobDetails.requiredSkills());

            String strengths = "General technical skills";
            String gaps      = "To be assessed";
            try {
                ScreeningReportClient.ScreeningReportDto report =
                        screeningReportClient.getScreeningReport(rId, jId);
                if (report != null) {
                    strengths = report.strengths();
                    gaps      = report.skillGaps();
                }
            } catch (Exception e) {
                log.warn("[InterviewQuestionTool] No screening report — using defaults");
            }

            final String finalStrengths = strengths;
            final String finalGaps      = gaps;

            String rawResponse = chatClient.prompt()
                    .user(u -> u.text("""
                            Generate exactly {count} {focus} interview questions for:

                            Candidate: {candidate}
                            Position: {job}
                            Required Skills: {skills}
                            Candidate Strengths: {strengths}
                            Skill Gaps: {gaps}

                            For each question provide (format each as a numbered block):
                            Q[N]: <question text>
                            SKILL: <skill being tested>
                            EXPECTED: <brief expected answer or keywords>
                            DIFFICULTY: EASY|MEDIUM|HARD

                            Rules:
                            - Mix questions that verify strengths AND probe skill gaps
                            - Make technical questions specific, not generic
                            - For BEHAVIORAL focus, use STAR method scenarios
                            - Keep expected answers concise (2-3 sentences max)
                            """)
                            .param("count",     String.valueOf(safeCount))
                            .param("focus",     focusArea)
                            .param("candidate", candidateName)
                            .param("job",       jobTitle)
                            .param("skills",    jobSkills)
                            .param("strengths", finalStrengths)
                            .param("gaps",      finalGaps))
                    .call()
                    .content();

            List<ToolDtos.InterviewQuestion> questions = parseQuestions(rawResponse);
            return new ToolDtos.InterviewQuestionSet(rId, candidateName, jobTitle, questions);

        } catch (Exception e) {
            log.error("[InterviewQuestionTool] Failed: {}", e.getMessage());
            return new ToolDtos.InterviewQuestionSet(
                    safeUUID(resumeId), "Unknown", "Unknown",
                    List.of(new ToolDtos.InterviewQuestion(
                            1, "Unable to generate questions: " + e.getMessage(),
                            "ERROR", "", "UNKNOWN"
                    ))
            );
        }
    }

    private List<ToolDtos.InterviewQuestion> parseQuestions(String raw) {
        List<ToolDtos.InterviewQuestion> questions = new ArrayList<>();
        String[] blocks = raw.split("(?=Q\\d+:)");
        int num = 1;
        for (String block : blocks) {
            if (block.isBlank()) continue;
            try {
                String q        = extractLine(block, "Q" + num + ":");
                String skill    = extractLine(block, "SKILL:");
                String expected = extractLine(block, "EXPECTED:");
                String diff     = extractLine(block, "DIFFICULTY:");
                if (!q.isEmpty()) {
                    questions.add(new ToolDtos.InterviewQuestion(num++, q, skill, expected, diff));
                }
            } catch (Exception e) {
                log.debug("[InterviewQuestionTool] Parse block failed: {}", e.getMessage());
            }
        }
        return questions;
    }

    private String extractLine(String block, String prefix) {
        for (String line : block.split("\n")) {
            if (line.trim().startsWith(prefix)) {
                return line.trim().substring(prefix.length()).trim();
            }
        }
        return "";
    }

    private UUID safeUUID(String s) {
        try { return UUID.fromString(s.trim()); }
        catch (Exception e) { return UUID.randomUUID(); }
    }
}
