package net.mhyndi.ecombot.formatting;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Formats Markdown responses from {@link net.mhyndi.ecombot.agents.EcomAIAgent}
 * into clean, aligned monospace tables and rich text for Discord and Telegram.
 */
public final class ResponseFormatter {

    private static final Pattern SEPARATOR_ROW = Pattern.compile("^\\|?\\s*:?-{2,}:?\\s*(\\|\\s*:?-{2,}:?\\s*)*\\|?$");
    private static final Pattern BOLD_PATTERN = Pattern.compile("\\*\\*(.+?)\\*\\*");
    private static final Pattern INLINE_CODE_PATTERN = Pattern.compile("`([^`]+)`");
    private static final Pattern HEADING_PATTERN = Pattern.compile("(?m)^#{1,6}\\s+(.+)$");
    private static final Pattern BR_TAG_PATTERN = Pattern.compile("(?i)<br\\s*/?>");

    private ResponseFormatter() {
    }

    /**
     * Formats Markdown for Discord: cleans up raw HTML breaks and wraps Markdown
     * pipe tables into evenly padded monospace code blocks so columns stay aligned.
     */
    public static String formatForDiscord(String raw) {
        if (raw == null || raw.isBlank()) return "";
        String cleaned = BR_TAG_PATTERN.matcher(raw).replaceAll(", ");
        String[] lines = cleaned.split("\\R", -1);
        StringBuilder out = new StringBuilder();
        boolean inCodeFence = false;

        int i = 0;
        while (i < lines.length) {
            String line = lines[i];
            if (line.trim().startsWith("```")) {
                inCodeFence = !inCodeFence;
                out.append(line).append('\n');
                i++;
                continue;
            }
            if (!inCodeFence && isTableStart(lines, i)) {
                int end = findTableEnd(lines, i);
                String aligned = alignTable(lines, i, end);
                out.append("```\n").append(aligned).append("\n```\n");
                i = end;
                continue;
            }
            out.append(line).append('\n');
            i++;
        }
        return out.toString().stripTrailing();
    }

    /**
     * Formats Markdown for Telegram HTML parse mode: escapes HTML entities,
     * renders headings and bold text with {@code <b>}, inline code with {@code <code>},
     * and aligns Markdown pipe tables inside monospace {@code <pre>} blocks.
     */
    public static String formatForTelegramHtml(String raw) {
        if (raw == null || raw.isBlank()) return "";
        String cleaned = BR_TAG_PATTERN.matcher(raw).replaceAll(", ");
        String[] lines = cleaned.split("\\R", -1);
        StringBuilder out = new StringBuilder();
        boolean inCodeFence = false;
        StringBuilder codeBuf = new StringBuilder();

        int i = 0;
        while (i < lines.length) {
            String line = lines[i];
            if (line.trim().startsWith("```")) {
                if (!inCodeFence) {
                    inCodeFence = true;
                    codeBuf.setLength(0);
                } else {
                    inCodeFence = false;
                    out.append("<pre>").append(escapeHtml(codeBuf.toString().stripTrailing())).append("</pre>\n");
                }
                i++;
                continue;
            }
            if (inCodeFence) {
                codeBuf.append(line).append('\n');
                i++;
                continue;
            }
            if (isTableStart(lines, i)) {
                int end = findTableEnd(lines, i);
                String aligned = alignTable(lines, i, end);
                out.append("<pre>").append(escapeHtml(aligned)).append("</pre>\n");
                i = end;
                continue;
            }
            out.append(formatInlineTelegramHtml(line)).append('\n');
            i++;
        }
        if (inCodeFence && codeBuf.length() > 0) {
            out.append("<pre>").append(escapeHtml(codeBuf.toString().stripTrailing())).append("</pre>\n");
        }
        return out.toString().stripTrailing();
    }

    private static String formatInlineTelegramHtml(String line) {
        String escaped = escapeHtml(line);
        // Convert headings (### Title -> <b>Title</b>)
        Matcher heading = HEADING_PATTERN.matcher(escaped);
        if (heading.matches()) {
            return "<b>" + BOLD_PATTERN.matcher(heading.group(1)).replaceAll("$1") + "</b>";
        }
        // Convert inline `code` -> <code>code</code>
        escaped = INLINE_CODE_PATTERN.matcher(escaped).replaceAll("<code>$1</code>");
        // Convert **bold** -> <b>bold</b>
        escaped = BOLD_PATTERN.matcher(escaped).replaceAll("<b>$1</b>");
        return escaped;
    }

    private static boolean isTableStart(String[] lines, int idx) {
        if (idx + 1 >= lines.length) return false;
        return looksLikePipeRow(lines[idx]) && SEPARATOR_ROW.matcher(lines[idx + 1].trim()).matches();
    }

    private static boolean looksLikePipeRow(String line) {
        String trimmed = line.trim();
        return trimmed.contains("|") && trimmed.replace("|", "").trim().length() > 0;
    }

    private static int findTableEnd(String[] lines, int start) {
        int i = start + 2;
        while (i < lines.length && looksLikePipeRow(lines[i])) {
            i++;
        }
        return i;
    }

    private static String alignTable(String[] lines, int start, int end) {
        List<String[]> rows = new ArrayList<>();
        int maxCols = 0;

        for (int i = start; i < end; i++) {
            if (i == start + 1 && SEPARATOR_ROW.matcher(lines[i].trim()).matches()) {
                continue;
            }
            String[] cells = splitRow(lines[i]);
            maxCols = Math.max(maxCols, cells.length);
            rows.add(cells);
        }

        int[] widths = new int[maxCols];
        for (String[] row : rows) {
            for (int c = 0; c < row.length; c++) {
                widths[c] = Math.max(widths[c], row[c].length());
            }
        }

        StringBuilder sb = new StringBuilder();
        for (int r = 0; r < rows.size(); r++) {
            String[] row = rows.get(r);
            for (int c = 0; c < maxCols; c++) {
                if (c > 0) sb.append(" | ");
                String cell = c < row.length ? row[c] : "";
                sb.append(padRight(cell, widths[c]));
            }
            if (r == 0) {
                sb.append('\n');
                for (int c = 0; c < maxCols; c++) {
                    if (c > 0) sb.append("-+-");
                    sb.append("-".repeat(widths[c]));
                }
            }
            if (r < rows.size() - 1) {
                sb.append('\n');
            }
        }
        return sb.toString();
    }

    private static String[] splitRow(String line) {
        String trimmed = line.trim();
        if (trimmed.startsWith("|")) trimmed = trimmed.substring(1);
        if (trimmed.endsWith("|")) trimmed = trimmed.substring(0, trimmed.length() - 1);
        String[] parts = trimmed.split("\\|", -1);
        for (int i = 0; i < parts.length; i++) {
            parts[i] = parts[i].trim().replace("**", "");
        }
        return parts;
    }

    private static String padRight(String text, int width) {
        if (text.length() >= width) return text;
        return text + " ".repeat(width - text.length());
    }

    private static String escapeHtml(String s) {
        return s.replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;");
    }
}
