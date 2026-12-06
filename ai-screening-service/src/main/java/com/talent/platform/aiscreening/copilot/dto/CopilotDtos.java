package com.talent.platform.aiscreening.copilot.dto;

import java.time.LocalDateTime;
import java.util.List;

public class CopilotDtos {

    public record CopilotRequest(
            String message,
            String jobDescriptionId,
            String conversationId,
            CopilotMode mode
    ) {
        public CopilotRequest {
            if (mode == null) mode = CopilotMode.TOOL_ASSISTED;
        }
    }

    public enum CopilotMode { TOOL_ASSISTED, AGENT }

    public record CopilotResponse(
            String conversationId,
            String answer,
            List<String> toolsUsed,
            LocalDateTime timestamp
    ) {}
}
