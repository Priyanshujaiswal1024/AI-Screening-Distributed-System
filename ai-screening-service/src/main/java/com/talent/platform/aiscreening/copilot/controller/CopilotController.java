package com.talent.platform.aiscreening.copilot.controller;

import com.talent.platform.aiscreening.copilot.dto.CopilotDtos;
import com.talent.platform.aiscreening.copilot.service.CopilotService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/copilot")
@RequiredArgsConstructor
public class CopilotController {

    private final CopilotService copilotService;

    @PostMapping("/chat")
    public ResponseEntity<CopilotDtos.CopilotResponse> chat(
            @Valid @RequestBody CopilotRequest request,
            @RequestHeader("X-User-Email") String recruiterEmail
    ) {
        CopilotDtos.CopilotResponse response = copilotService.chat(
                new CopilotDtos.CopilotRequest(
                        request.message(),
                        request.jobDescriptionId(),
                        request.conversationId(),
                        request.mode()
                ),
                recruiterEmail
        );
        return ResponseEntity.ok(response);
    }

    record CopilotRequest(
            @NotBlank(message = "message must not be blank")
            @Size(max = 2000)
            String message,
            String jobDescriptionId,
            String conversationId,
            CopilotDtos.CopilotMode mode
    ) {}
}
