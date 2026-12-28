package net.mhyndi.ecombot.controllers;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.session.SessionService;
import org.springframework.ai.session.advisor.SessionAdvisors;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class EcomChatbotController {
    private final ChatClient chatClient;

    public EcomChatbotController(ChatClient.Builder chatClientBuilder,
                                 SessionService sessionService) {
        this.chatClient = chatClientBuilder
                .defaultAdvisors(SessionAdvisors.builder(sessionService).build())
                .build();
    }

    @GetMapping(value = "/chat", produces = MediaType.TEXT_PLAIN_VALUE)
    public String chat(
            @RequestParam(name = "query", defaultValue = "Hello") String query,
            @RequestParam(name = "sessionId", defaultValue = "default") String sessionId) {
        return chatClient.prompt(query)
                .advisors(SessionAdvisors.session(sessionId))
                .call()
                .content();
    }
}
