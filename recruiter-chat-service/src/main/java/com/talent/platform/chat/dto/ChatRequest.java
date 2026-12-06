package com.talent.platform.chat.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.UUID;

@Getter
@Setter
@NoArgsConstructor
public class ChatRequest {

    private UUID jobId;
    private UUID resumeId;

    @NotBlank(message = "message must not be blank")
    @Size(max = 4000, message = "message too long")
    private String message;

    private String conversationId;
}
