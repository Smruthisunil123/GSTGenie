class ReminderService {
  constructor() {
    this.reminders = [];
  }

  createReminder({ title, time, priority = "medium" }) {
    const reminder = {
      id: Date.now(),
      title,
      time,
      priority,
      status: "pending",
    };

    this.reminders.push(reminder);
    return reminder;
  }

  getAllReminders() {
    return this.reminders;
  }

  deleteReminder(id) {
    this.reminders = this.reminders.filter((r) => r.id !== id);
  }
}

export default new ReminderService();
