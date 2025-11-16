import { createTool } from "@mastra/core/tools";
import { z } from "zod";

export const getCurrentTimeTool = createTool({
  id: "get-current-time",
  description:
    "Get the current local date and time with full details including day of week, date, and time",
  inputSchema: z.object({}),
  outputSchema: z.object({
    dateTime: z
      .string()
      .describe("Full formatted date and time (e.g., 'Sunday, November 16, 2025, 3:45:30 PM')"),
    date: z.string().describe("Just the date (e.g., 'November 16, 2025')"),
    time: z.string().describe("Just the time (e.g., '3:45:30 PM')"),
    dayOfWeek: z.string().describe("Day of the week (e.g., 'Sunday')"),
    timestamp: z.number().describe("Unix timestamp in milliseconds"),
    timeOfDay: z
      .enum(["morning", "afternoon", "evening", "night"])
      .describe("Period of the day for context-aware greetings"),
  }),
  execute: async () => {
    const now = new Date();

    // Get time components for determining time of day
    const hours = now.getHours();
    let timeOfDay: "morning" | "afternoon" | "evening" | "night";

    if (hours >= 5 && hours < 12) {
      timeOfDay = "morning";
    } else if (hours >= 12 && hours < 17) {
      timeOfDay = "afternoon";
    } else if (hours >= 17 && hours < 21) {
      timeOfDay = "evening";
    } else {
      timeOfDay = "night";
    }

    // Format full date and time
    const dateTimeFormatter = new Intl.DateTimeFormat("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });

    // Format just date
    const dateFormatter = new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });

    // Format just time
    const timeFormatter = new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });

    // Get day of week
    const dayFormatter = new Intl.DateTimeFormat("en-US", {
      weekday: "long",
    });

    return {
      dateTime: dateTimeFormatter.format(now),
      date: dateFormatter.format(now),
      time: timeFormatter.format(now),
      dayOfWeek: dayFormatter.format(now),
      timestamp: now.getTime(),
      timeOfDay: timeOfDay,
    };
  },
});
