package com.talent.platform.aiscreening.tools;

import com.talent.platform.aiscreening.client.ResumeManagementClient;
import com.talent.platform.aiscreening.tools.dto.ToolDtos;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.tool.annotation.Tool;
import org.springframework.ai.tool.annotation.ToolParam;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
@RequiredArgsConstructor
@Slf4j
public class ResumeSearchTool {

    private final ResumeManagementClient resumeManagementClient;

    @Tool(description = """
            Search for candidate resumes in the database.
            Use this tool when the recruiter asks to find, search, or list candidates.
            Can filter by skill keywords, candidate name, email, or status (UPLOADED/PARSED/SCREENED/FAILED).
            Returns a list of matching candidates with their resume IDs.
            """)
    public List<ToolDtos.CandidateSearchResult> searchResumes(
            @ToolParam(description = "Skill keyword to search for (e.g., 'Java', 'Spring Boot', 'Kafka'). Pass empty string to search all.") String skillKeyword,
            @ToolParam(description = "Candidate name or partial name to filter by. Pass empty string to skip.") String candidateName,
            @ToolParam(description = "Filter by status: UPLOADED, PARSED, SCREENED, FAILED, or ALL") String status,
            @ToolParam(description = "Maximum number of results to return (1-50)") int limit
    ) {
        log.info("[ResumeSearchTool] skillKeyword='{}' name='{}' status='{}' limit={}",
                skillKeyword, candidateName, status, limit);

        int safeLimit = Math.min(Math.max(limit, 1), 50);

        try {

            List<ResumeManagementClient.CandidateSearchDto> raw =
                    resumeManagementClient.searchCandidates(
                            skillKeyword, candidateName, status, safeLimit);

            List<ToolDtos.CandidateSearchResult> results = raw.stream()
                    .map(dto -> new ToolDtos.CandidateSearchResult(
                            dto.resumeId(),
                            dto.candidateName(),
                            dto.candidateEmail(),
                            dto.status(),
                            dto.fileUrl()
                    ))
                    .toList();

            log.info("[ResumeSearchTool] Found {} candidates", results.size());
            return results;

        } catch (Exception e) {
            log.error("[ResumeSearchTool] Search failed: {}", e.getMessage());
            return List.of();
        }
    }
}
