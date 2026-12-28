package net.mhyndi.ecombot.controllers;

import net.mhyndi.ecombot.agents.EcomAIAgent;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import reactor.core.publisher.Flux;

@RestController
public class EcomChatbotController {
    private final EcomAIAgent ecomAIAgent;

    public EcomChatbotController(EcomAIAgent ecomAIAgent) {
        this.ecomAIAgent = ecomAIAgent;
    }

    @GetMapping(value = "/chat", produces = MediaType.TEXT_PLAIN_VALUE)
    public String chat(
            @RequestParam(name = "query", defaultValue = "Hello") String query,
            @RequestParam(name = "sessionId", defaultValue = "default") String sessionId) {
        return ecomAIAgent.chat(query, sessionId);
    }

    @GetMapping(value = "/chatStream", produces = MediaType.TEXT_PLAIN_VALUE)
    public Flux<String> chatStream(
            @RequestParam(name = "query", defaultValue = "Hello") String query,
            @RequestParam(name = "sessionId", defaultValue = "default") String sessionId) {
        return ecomAIAgent.chatStream(query, sessionId);
    }
}
