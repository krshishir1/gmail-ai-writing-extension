import express from "express";
import * as aiController from "../controllers/ai.controller.js";

const router = express.Router();

// Draft generation
router.post("/draft", aiController.generateDrafts);

// Individual edit action endpoints
router.post("/simplify", aiController.simplifyText);
router.post("/improve", aiController.improveText);
router.post("/rewrite", aiController.rewriteText);
router.post("/shorten", aiController.shortenText);
router.post("/lengthen", aiController.lengthenText);
router.post("/custom", aiController.customEdit);

// Generic edit endpoint (backward-compatible)
router.post("/edit", aiController.editText);

// Reply suggestions
router.post("/reply-suggestions", aiController.replySuggestions);

export default router;
