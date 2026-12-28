package net.mhyndi.ecombot.discord;

import com.zgamelogic.discord.annotations.DiscordController;
import com.zgamelogic.discord.annotations.DiscordMapping;
import net.dv8tion.jda.api.events.message.MessageReceivedEvent;
import net.mhyndi.ecombot.agents.EcomAIAgent;
import net.mhyndi.ecombot.formatting.ResponseFormatter;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

@DiscordController
public class DiscordBot {
    private static final Logger log = LoggerFactory.getLogger(DiscordBot.class);
    private static final int DISCORD_MAX_LENGTH = 2000;

    private final EcomAIAgent ecomAIAgent;

    public DiscordBot(EcomAIAgent ecomAIAgent) {
        this.ecomAIAgent = ecomAIAgent;
    }

    @DiscordMapping
    public void perform(MessageReceivedEvent event) {
        if (event.getAuthor().isBot()) return;

        String query = event.getMessage().getContentRaw();
        log.info("Discord message from {} in #{}: '{}'",
                event.getAuthor().getName(), event.getChannel().getName(), query);

        if (query == null || query.isBlank()) {
            log.warn("Received blank Discord message content (check that Message Content Intent is enabled in Discord Developer Portal).");
            return;
        }

        try {
            event.getChannel().sendTyping().queue(
                    null,
                    err -> log.warn("Could not send Discord typing indicator: {}", err.getMessage())
            );
        } catch (Exception e) {
            log.warn("Could not trigger Discord typing indicator: {}", e.getMessage());
        }

        try {
            String response = ecomAIAgent.chat(query, "discord-" + event.getChannel().getId());
            if (response == null || response.isBlank()) {
                log.warn("EcomAIAgent returned an empty response for Discord query: '{}'", query);
                return;
            }
            String formatted = ResponseFormatter.formatForDiscord(response);
            log.info("Sending Discord reply ({} chars) to #{}", formatted.length(), event.getChannel().getName());
            sendChunked(event, formatted);
        } catch (Exception e) {
            log.error("Error processing Discord message", e);
        }
    }

    private void sendChunked(MessageReceivedEvent event, String text) {
        int start = 0;
        while (start < text.length()) {
            int end = Math.min(start + DISCORD_MAX_LENGTH, text.length());
            if (end < text.length()) {
                int lastNewline = text.lastIndexOf('\n', end);
                if (lastNewline > start) {
                    end = lastNewline;
                }
            }
            event.getChannel()
                    .sendMessage(text.substring(start, end))
                    .queue(null, err -> log.error("Failed to send Discord message: {}", err.getMessage()));
            start = (end < text.length() && text.charAt(end) == '\n') ? end + 1 : end;
        }
    }
}
