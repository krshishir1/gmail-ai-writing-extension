import { BedrockRuntimeClient, InvokeModelCommand } from "@aws-sdk/client-bedrock-runtime";
import { COMPOSE_SYSTEM_PROMPT, getComposeUserPrompt, EDIT_SYSTEM_PROMPT, EDIT_PROMPTS, REPLY_SYSTEM_PROMPT, createReplyAssistantMessage } from "../prompts/compose.prompt.js";

class AIService {
    constructor() {
        this.client = new BedrockRuntimeClient({
            region: "us-east-1",
        });
        this.modelId = "global.anthropic.claude-sonnet-4-5-20250929-v1:0";
    }

    /**
     * Foolproof JSON extractor
     * AI often adds markdown blocks or preamble. This finds the actual JSON content.
     */
    _extractJson(text) {
        try {
            // 1. Try direct parsing first
            return JSON.parse(text);
        } catch (e) {
            // 2. Try to find content inside markdown code blocks ```json ... ```
            const codeBlockRegex = /```(?:json)?\s*([\s\S]*?)\s*```/g;
            const match = codeBlockRegex.exec(text);
            if (match && match[1]) {
                try {
                    return JSON.parse(match[1]);
                } catch (innerError) {
                    console.error("Failed to parse JSON inside code block");
                }
            }

            // 3. Last resort: find the first '[' or '{' and the last ']' or '}'
            const startIdx = Math.min(
                text.indexOf('[') === -1 ? Infinity : text.indexOf('['),
                text.indexOf('{') === -1 ? Infinity : text.indexOf('{')
            );
            const endIdx = Math.max(text.lastIndexOf(']'), text.lastIndexOf('}'));

            if (startIdx !== Infinity && endIdx !== -1) {
                const potentialJson = text.substring(startIdx, endIdx + 1);
                try {
                    return JSON.parse(potentialJson);
                } catch (lastError) {
                    console.error("Final JSON extraction attempt failed");
                }
            }

            throw new Error(`Could not extract valid JSON from AI response: ${text.substring(0, 100)}...`);
        }
    }

    async _invokeModel(systemPrompt, userMessage) {
        const payload = {
            anthropic_version: "bedrock-2023-05-31",
            max_tokens: 4096,
            system: systemPrompt,
            messages: [
                {
                    role: "user",
                    content: userMessage,
                },
            ],
        };

        const command = new InvokeModelCommand({
            modelId: this.modelId,
            contentType: "application/json",
            accept: "application/json",
            body: JSON.stringify(payload),
        });

        const response = await this.client.send(command);
        const responseBody = JSON.parse(new TextDecoder().decode(response.body));

        let resultText = "";
        if (responseBody.content && Array.isArray(responseBody.content)) {
            resultText = responseBody.content[0].text;
        }

        return resultText.trim();
    }

    async generateDrafts(prompt) {
        try {
            const userMessage = getComposeUserPrompt(prompt);
            const rawResponse = await this._invokeModel(COMPOSE_SYSTEM_PROMPT, userMessage);

            // Use the foolproof extractor
            const parsed = this._extractJson(rawResponse);

            // Handle error response from AI if defined in prompt
            if (parsed.error) {
                return { error: parsed.error };
            }

            // Ensure we return an array
            return Array.isArray(parsed) ? parsed : [parsed];
        } catch (error) {
            console.error("AI Generation Error:", error);
            throw error;
        }
    }

    /**
     * Rewrite text based on an action (simplify, improve, etc.)
     */
    async editText(action, text, instructions = "") {
        try {
            const promptGenerator = EDIT_PROMPTS[action] || EDIT_PROMPTS.improve;
            const userMessage = promptGenerator(text, instructions);
            
            return await this._invokeModel(EDIT_SYSTEM_PROMPT, userMessage);
        } catch (error) {
            console.error("AIService Error (editText):", error);
            throw error;
        }
    }

    /**
     * Generate reply suggestions for a personal email thread.
     * Returns [{title, reply}]
     */
    async generateReplies(threadContext, latestEmail) {
        if (!latestEmail) {
            throw new Error("Latest email content is required.");
        }

        const userMessage = createReplyAssistantMessage(threadContext, latestEmail);
        const rawResponse = await this._invokeModel(REPLY_SYSTEM_PROMPT, userMessage);

        try {
            const parsed = this._extractJson(rawResponse);

            if (!Array.isArray(parsed) || parsed.length === 0) {
                throw new Error("Invalid reply suggestions format from AI");
            }

            return parsed.map(item => ({
                title: item.title?.trim() || "Suggested Reply",
                reply: item.reply?.trim() || ""
            }));
        } catch (error) {
            console.error("Error generating replies:", error);
            throw new Error("Failed to generate reply suggestions.");
        }
    }
}

export default new AIService();
