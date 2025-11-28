import express from "express";
import ReminderService from "./reminder.service.js";

const router = express.Router();

router.get("/", (req, res) => {
  res.json(ReminderService.getAllReminders());
});

export default router;
