import cron from "node-cron";
import moment from "moment-timezone";
import ReminderService from "./reminder.service.js";

console.log("🔄 Reminder cron loaded");

// Runs every minute
cron.schedule("* * * * *", () => {
  const now = moment().tz("Asia/Kolkata");
  console.log("⏳ Cron running at:", now.format("YYYY-MM-DD HH:mm:ss"));

  const reminders = ReminderService.getAllReminders();

  reminders.forEach((reminder) => {
    if (reminder.status !== "pending") return;

    const reminderTime = moment(reminder.time).tz("Asia/Kolkata");

    if (now.isSameOrAfter(reminderTime)) {
      reminder.status = "triggered";
      console.log("⏰ REMINDER TRIGGERED:", reminder.title);
    }
  });
});
