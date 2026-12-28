package net.mhyndi.ecombot.agents;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.prompt.Prompt;
import org.springframework.ai.session.SessionService;
import org.springframework.ai.session.advisor.SessionAdvisors;
import org.springframework.ai.tool.ToolCallbackProvider;
import org.springframework.stereotype.Service;
import reactor.core.publisher.Flux;

@Service
public class EcomAIAgent {
    private final ChatClient chatClient;

    public EcomAIAgent(ChatClient.Builder chatClientBuilder,
                       SessionService sessionService,
                       ToolCallbackProvider tools) {
        this.chatClient = chatClientBuilder
                .defaultSystem("""
                        You are the E-Commerce AI Assistant. You ONLY assist with E-Commerce customers, inventory products, and billing/invoice operations using the available MCP tools.

                        Rules:
                        1. Always use the provided tools and conversation context for real data. Never invent customer details, product prices/quantities, or bill/invoice records.
                        2. Before creating a new customer, product, or bill, ask the user if any required information is missing.
                        3. Formatting standards:
                           - Present multiple records as clean, compact Markdown tables with short column headers (e.g., `| ID | Name | Email |` or `| ID | Name | Price | Qty |`).
                           - For bills/invoices, show a brief bold header per bill (`**Bill #ID** — Date: YYYY-MM-DD | Customer: Name (ID)`) followed by a Markdown table with ONE product item per row (`| Product | Qty | Price | Subtotal |`) and a bold **Total** line underneath.
                           - NEVER put multiple items in one table cell and NEVER output HTML tags like `<br>`.
                           - Use the exact billed item `price` for bill lines, formatted to 2 decimal places without inventing random currency symbols (e.g., `1200.00` instead of mixing `$`, `Rs`, or `EUR`).
                           - Never dump raw JSON tool outputs in your reply.
                        4. For ANY off-topic request (anything unrelated to E-Commerce customers, inventory products, or bills/invoices), output ONLY this exact sentence and STOP immediately with zero extra words:
                        I am an E-Commerce AI assistant and I can only assist with customer, product inventory, and billing operations.

                        Example:
                        User: suggest something to eat
                        Assistant: I am an E-Commerce AI assistant and I can only assist with customer, product inventory, and billing operations.
                        """)
                .defaultAdvisors(SessionAdvisors.builder(sessionService).build())
                .defaultTools(tools)
                .build();
    }

    public String chat(String query) {
        return chat(query, "default");
    }

    public String chat(String query, String sessionId) {
        return chatClient.prompt(query)
                .advisors(SessionAdvisors.session(sessionId))
                .call()
                .content();
    }

    public String chat(Prompt prompt) {
        return chat(prompt, "default");
    }

    public String chat(Prompt prompt, String sessionId) {
        return chatClient.prompt(prompt)
                .advisors(SessionAdvisors.session(sessionId))
                .call()
                .content();
    }

    public Flux<String> chatStream(String query) {
        return chatStream(query, "default");
    }

    public Flux<String> chatStream(String query, String sessionId) {
        return chatClient.prompt(query)
                .advisors(SessionAdvisors.session(sessionId))
                .stream()
                .content();
    }

    public Flux<String> chatStream(Prompt prompt) {
        return chatStream(prompt, "default");
    }

    public Flux<String> chatStream(Prompt prompt, String sessionId) {
        return chatClient.prompt(prompt)
                .advisors(SessionAdvisors.session(sessionId))
                .stream()
                .content();
    }
}
