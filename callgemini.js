const axios = require("axios");
const logger = require("./utils/logger");
require('dotenv').config()

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_URL = process.env.GEMINI_URL;
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const OPENROUTER_API_URL = process.env.OPENROUTER_API_URL;



async function askAIBot({
    systemPrompt = "",
    history = [],
    temperature = 0.7,
    maxTokens = 80,
}) {

    const startTime = Date.now();

    try {

        logger.info(`[AI] Using Gemini provider`);

        const result = await callGemini({
            systemPrompt,
            history,
            temperature,
            maxTokens,
        });

        const latency = Date.now() - startTime;

        logger.info(`[AI] Gemini response generated in ${latency} ms`);

        return result;

    } catch (error) {

        logger.warn(`[AI] Gemini failed. Switching to OpenRouter fallback`);

        try {

            const result = await callOpenRouter(history, systemPrompt);

            const latency = Date.now() - startTime;

            logger.info(`[AI] OpenRouter fallback succeeded in ${latency} ms`);

            return result;

        } catch (fallbackError) {

            logger.error(`[AI] Both AI providers failed`, fallbackError);

            throw new Error("AI service unavailable");
        }
    }
}



/**
 * Gemini API call
 */

async function callGemini({
    systemPrompt = "",
    history = [],
    temperature = 0.7,
    maxTokens = 80,
}) {

    try {

        const contents = [];

        if (systemPrompt) {
            contents.push({
                role: "user",
                parts: [{ text: systemPrompt }],
            });
        }

        history.forEach((msg) => {
            contents.push({
                role: msg.role,
                parts: [{ text: msg.content }],
            });
        });

        logger.info(`[Gemini] Sending request with ${history.length} history messages`);

        const response = await axios.post(
            `${GEMINI_URL}?key=${GEMINI_API_KEY}`,
            {
                contents,
                generationConfig: {
                    temperature,
                    maxOutputTokens: maxTokens,
                },
            },
            {
                headers: {
                    "Content-Type": "application/json",
                },
                timeout: 15000
            }
        );

        const text =
            response.data?.candidates?.[0]?.content?.parts?.[0]?.text || "";

        logger.info(`[Gemini] Response received`);

        return cleanText(text);

    } catch (error) {

        logger.error(
            `[Gemini] API request failed`,
            error.response?.data || error.message
        );

        throw new Error("Gemini request failed");
    }
}



/**
 * OpenRouter fallback
 */

async function callOpenRouter(history, systemPrompt) {

    try {

        const messages = [];

        if (systemPrompt) {
            messages.push({
                role: "system",
                content: systemPrompt
            });
        }

        messages.push(...convertHistoryForOpenRouter(history));

        logger.info(`[OpenRouter] Sending fallback request`);

        const response = await axios.post(
            OPENROUTER_API_URL,
            {
                model: "meta-llama/llama-3-8b-instruct",
                messages: messages
            },
            {
                headers: {
                    Authorization: `Bearer ${OPENROUTER_API_KEY}`,
                    "Content-Type": "application/json"
                },
                timeout: 15000
            }
        );

        const text =
            response.data?.choices?.[0]?.message?.content || "";

        logger.info(`[OpenRouter] Response received`);

        return cleanText(text);

    } catch (error) {

        logger.error(
            `[OpenRouter] API request failed`,
            error.response?.data || error.message
        );

        throw error;
    }
}



/**
 * Convert history for OpenRouter
 */

function convertHistoryForOpenRouter(history) {

    return history.map(msg => ({
        role: msg.role === "model" ? "assistant" : msg.role,
        content: msg.content
    }));

}



/**
 * Clean AI output
 */

function cleanText(text) {

    return text
        .replace(/\\n/g, " ")
        .replace(/\\"/g, '"')
        .replace(/\s+/g, " ")
        .trim();
}



module.exports = askAIBot