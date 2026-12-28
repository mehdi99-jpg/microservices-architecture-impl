package net.mhyndi.ecombot.discord;

import com.zgamelogic.discord.annotations.DiscordController;
import com.zgamelogic.discord.annotations.DiscordMapping;
import net.dv8tion.jda.api.events.message.MessageReceivedEvent;
import net.mhyndi.ecombot.agents.EcomAIAgent;

@DiscordController
public class DiscordBot {
    private static final int DISCORD_MAX_LENGTH = 2000;

    private final EcomAIAgent ecomAIAgent;

    public DiscordBot(EcomAIAgent ecomAIAgent) {
        this.ecomAIAgent = ecomAIAgent;
    }

    @DiscordMapping
    private void perform(MessageReceivedEvent event) {
        if (event.getAuthor().isBot()) return;
        String query = event.getMessage().getContentRaw();
        if (query == null || query.isBlank()) return;

        event.getChannel().sendTyping().queue();
        String response = ecomAIAgent.chat(query, "discord-" + event.getChannel().getId());
        if (response == null || response.isBlank()) return;

        sendChunked(event, response);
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
            event.getChannel().sendMessage(text.substring(start, end)).queue();
            start = (end < text.length() && text.charAt(end) == '\n') ? end + 1 : end;
        }
    }
}
