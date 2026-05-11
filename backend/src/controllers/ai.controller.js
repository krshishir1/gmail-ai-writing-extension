import aiService from "../services/ai.service.js";

export const generateDrafts = async (req, res) => {
    const requestId = Math.random().toString(36).substring(7);
    try {
        const { prompt } = req.body;
        console.log(`[${requestId}] 📨 Draft Request: "${prompt?.substring(0, 50)}${prompt?.length > 50 ? '...' : ''}"`);

        if (!prompt) {
            console.warn(`[${requestId}] ⚠️ Missing prompt`);
            return res.status(400).json({ error: "Prompt is required" });
        }

        const drafts = await aiService.generateDrafts(prompt);
        
        console.log(`[${requestId}] ✅ Drafts Generated: ${Array.isArray(drafts) ? drafts.length : '1'} versions`);
        res.json({ drafts });
    } catch (error) {
        console.error(`[${requestId}] ❌ Draft generation error:`, error.message);
        res.status(500).json({ 
            success: false,
            error: error.message || "Failed to generate drafts" 
        });
    }
};

/**
 * Generic edit handler factory.
 * Creates a controller for a specific edit action.
 */
const createEditHandler = (action) => async (req, res) => {
    const requestId = Math.random().toString(36).substring(7);
    try {
        const { text, instructions } = req.body;
        console.log(`[${requestId}] ✍️ ${action.toUpperCase()} Request: "${text?.substring(0, 40)}..."`);

        if (!text || typeof text !== "string" || !text.trim()) {
            console.warn(`[${requestId}] ⚠️ Missing or empty text for ${action}`);
            return res.status(400).json({ error: "Selected text is required." });
        }

        if (action === "custom" && (!instructions || !instructions.trim())) {
            console.warn(`[${requestId}] ⚠️ Missing instructions for custom edit`);
            return res.status(400).json({ error: "Custom instructions are required." });
        }

        const result = await aiService.editText(action, text.trim(), instructions?.trim() || "");
        
        console.log(`[${requestId}] ✅ ${action.toUpperCase()} Complete`);
        res.json({ result });
    } catch (error) {
        console.error(`[${requestId}] ❌ ${action} error:`, error.message);
        res.status(500).json({ 
            success: false,
            error: error.message || `Failed to ${action} text` 
        });
    }
};

// Individual edit action handlers
export const simplifyText = createEditHandler("simplify");
export const improveText  = createEditHandler("improve");
export const rewriteText  = createEditHandler("rewrite");
export const shortenText  = createEditHandler("shorten");
export const lengthenText = createEditHandler("lengthen");
export const customEdit   = createEditHandler("custom");

// Keep backward-compatible generic endpoint
export const editText = async (req, res) => {
    const requestId = Math.random().toString(36).substring(7);
    try {
        const { action, text, instructions } = req.body;
        console.log(`[${requestId}] ✍️ Edit Request: [${action}] on text: "${text?.substring(0, 30)}..."`);

        if (!text) {
            console.warn(`[${requestId}] ⚠️ Missing text for edit`);
            return res.status(400).json({ error: "Text is required" });
        }

        const result = await aiService.editText(action, text, instructions);
        
        console.log(`[${requestId}] ✅ Edit Complete`);
        res.json({ result });
    } catch (error) {
        console.error(`[${requestId}] ❌ Text edit error:`, error.message);
        res.status(500).json({ 
            success: false,
            error: error.message || "Failed to edit text" 
        });
    }
};

export const replySuggestions = async (req, res) => {
    const requestId = Math.random().toString(36).substring(7);
    try {
        const { threadContext, latestEmail } = req.body;
        console.log(`[${requestId}] 💬 Reply Suggestions Request`);
        console.log(`[${requestId}]   Thread context: ${threadContext?.substring(0, 60)}...`);
        console.log(`[${requestId}]   Latest email: ${latestEmail?.substring(0, 60)}...`);

        if (!latestEmail || typeof latestEmail !== "string" || !latestEmail.trim()) {
            console.warn(`[${requestId}] ⚠️ Missing latest email content`);
            return res.status(400).json({ error: "Latest email content is required." });
        }

        const suggestions = await aiService.generateReplies(
            threadContext || "",
            latestEmail.trim()
        );
        
        console.log(`[${requestId}] ✅ Reply Suggestions Generated: ${suggestions.length} options`);
        suggestions.forEach((s, i) => console.log(`[${requestId}]   ${i+1}. "${s.title}"`));
        
        res.json({ suggestions });
    } catch (error) {
        console.error(`[${requestId}] ❌ Reply suggestions error:`, error.message);
        res.status(500).json({ 
            success: false,
            error: error.message || "Failed to generate reply suggestions" 
        });
    }
};
