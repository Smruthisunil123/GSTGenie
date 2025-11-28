// src/routes/invoice.routes.js
import express from "express";
import upload from "../middleware/upload.js";
import { generatePredictiveRecommendation } from '../services/insights.service.js'; // You may need a controller wrapper here 
import {
  getAllInvoices,
  getInvoiceById,
  uploadInvoice, 
} from "../controllers/invoice.controller.js";

const router = express.Router();

// GET /api/invoices
router.get("/", getAllInvoices);

// GET /api/invoices/:id
router.get("/:id", getInvoiceById);

// POST /api/invoices/upload
router.post("/upload", upload.single("file"), uploadInvoice);

router.post('/predict/recommendation', async (req, res) => {
  try {
      const { deficit, expenses } = req.body;
      
      if (deficit <= 0) {
          return res.status(200).json({ 
              title: "Balance Favorable", 
              message: "Your current ITC covers all liability. No action needed.",
              priority: "green"
          });
      }
      
      // This is where you call the function you just wrote
      const recommendation = await generatePredictiveRecommendation(deficit, expenses);

      res.status(200).json(recommendation);
  } catch (error) {
      console.error("Prediction API Error:", error);
      res.status(500).json({ title: "Error", message: "Failed to generate recommendation.", priority: "low" });
  }
});

// 👇 THIS LINE IS CRITICAL. DO NOT FORGET IT!
export default router;