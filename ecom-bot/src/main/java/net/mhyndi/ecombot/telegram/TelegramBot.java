package net.mhyndi.ecombot.telegram;

import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import net.mhyndi.ecombot.agents.EcomAIAgent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.telegram.telegrambots.client.okhttp.OkHttpTelegramClient;
import org.telegram.telegrambots.longpolling.TelegramBotsLongPollingApplication;
import org.telegram.telegrambots.longpolling.util.LongPollingSingleThreadUpdateConsumer;
import org.telegram.telegrambots.meta.api.methods.ActionType;
import org.telegram.telegrambots.meta.api.methods.send.SendChatAction;
import org.telegram.telegrambots.meta.api.methods.send.SendMessage;
import org.telegram.telegrambots.meta.api.objects.Update;
import org.telegram.telegrambots.meta.exceptions.TelegramApiException;
import org.telegram.telegrambots.meta.generics.TelegramClient;

@Component
public class TelegramBot implements LongPollingSingleThreadUpdateConsumer {
    private static final Logger log = LoggerFactory.getLogger(TelegramBot.class);
    private static final int TELEGRAM_MAX_LENGTH = 4096;

    private final EcomAIAgent aiAgent;
    private final String telegramBotToken;
    private TelegramClient telegramClient;
    private TelegramBotsLongPollingApplication botsApplication;

    public TelegramBot(EcomAIAgent aiAgent,
                       @Value("${telegram.bot.token:}") String telegramBotToken) {
        this.aiAgent = aiAgent;
        this.telegramBotToken = telegramBotToken;
    }

    @PostConstruct
    public void registerTelegramBot() {
        if (telegramBotToken == null || telegramBotToken.isBlank()) {
            log.warn("Telegram bot token is not set (TELEGRAM_BOT_TOKEN). Skipping Telegram bot startup.");
            return;
        }
        try {
            this.telegramClient = new OkHttpTelegramClient(telegramBotToken);
            this.botsApplication = new TelegramBotsLongPollingApplication();
            this.botsApplication.registerBot(telegramBotToken, this);
            log.info("Telegram bot registered and listening for messages.");
        } catch (TelegramApiException e) {
            log.error("Failed to register Telegram bot", e);
        }
    }

    @PreDestroy
    public void shutdown() {
        if (botsApplication != null) {
            try {
                botsApplication.close();
            } catch (Exception e) {
                log.error("Error closing Telegram bot application", e);
            }
        }
    }

    @Override
    public void consume(Update telegramRequest) {
        try {
            if (!telegramRequest.hasMessage()) return;
            String messageText = telegramRequest.getMessage().getText();
            if (messageText == null || messageText.isBlank()) return;

            Long chatId = telegramRequest.getMessage().getChatId();
            sendTypingAction(chatId);
            String answer = aiAgent.chat(messageText, "telegram-" + chatId);
            if (answer == null || answer.isBlank()) return;

            sendTextMessage(chatId, answer);
        } catch (Exception e) {
            log.error("Error processing Telegram update", e);
        }
    }

    private void sendTypingAction(Long chatId) {
        SendChatAction action = SendChatAction.builder()
                .chatId(chatId)
                .action(ActionType.TYPING.toString())
                .build();
        try {
            telegramClient.execute(action);
        } catch (TelegramApiException e) {
            log.debug("Could not send typing action", e);
        }
    }

    private void sendTextMessage(Long chatId, String text) {
        int start = 0;
        while (start < text.length()) {
            int end = Math.min(start + TELEGRAM_MAX_LENGTH, text.length());
            if (end < text.length()) {
                int lastNewline = text.lastIndexOf('\n', end);
                if (lastNewline > start) {
                    end = lastNewline;
                }
            }
            SendMessage message = SendMessage.builder()
                    .chatId(chatId)
                    .text(text.substring(start, end))
                    .build();
            try {
                telegramClient.execute(message);
            } catch (TelegramApiException e) {
                log.error("Failed to send Telegram message to chatId={}", chatId, e);
            }
            start = (end < text.length() && text.charAt(end) == '\n') ? end + 1 : end;
        }
    }
}
