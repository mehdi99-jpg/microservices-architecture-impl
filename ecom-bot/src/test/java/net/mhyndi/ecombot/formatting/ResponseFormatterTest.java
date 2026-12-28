package net.mhyndi.ecombot.formatting;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class ResponseFormatterTest {

    @Test
    void formatForTelegramHtmlAlignsTablesAndConvertsBold() {
        String markdown = """
                **Bill #1** — Customer: Mehdi

                | Product | Qty | Price |
                |---|---:|---:|
                | **Computer** | 20 | 1572.01 |
                | Printer | 2 | 1379.34 |

                **Total:** 34198.88
                """;

        String html = ResponseFormatter.formatForTelegramHtml(markdown);

        assertTrue(html.contains("<b>Bill #1</b> — Customer: Mehdi"));
        assertTrue(html.contains("<pre>"));
        assertTrue(html.contains("</pre>"));
        assertTrue(html.contains("Product  | Qty | Price  "));
        assertTrue(html.contains("---------+-----+--------"));
        assertTrue(html.contains("Computer | 20  | 1572.01"));
        assertTrue(html.contains("Printer  | 2   | 1379.34"));
        assertTrue(html.contains("<b>Total:</b> 34198.88"));
        assertFalse(html.contains("**"));
    }

    @Test
    void formatForDiscordWrapsAlignedTableInCodeBlockAndStripsBr() {
        String markdown = """
                Here are all customers:
                | ID | Name | Email |
                |---|---|---|
                | 1 | Mehdi | mehdi@gmail.com |
                | 2 | Hamza<br>Ali | hamza@gmail.com |
                """;

        String discord = ResponseFormatter.formatForDiscord(markdown);

        assertTrue(discord.contains("```\nID | Name"));
        assertTrue(discord.contains("Hamza, Ali"));
        assertFalse(discord.contains("<br>"));
        assertTrue(discord.endsWith("```"));
    }
}
