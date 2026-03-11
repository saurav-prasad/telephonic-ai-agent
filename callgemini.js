const axios = require("axios");
require('dotenv').config()

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_URL = process.env.GEMINI_URL;
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const OPENROUTER_API_URL = process.env.OPENROUTER_API_URL;



async function askAIBot({
    // prompt,  
    systemPrompt = "",
    history = [],
    temperature = 0.7,
    maxTokens = 80,
}) {
    try {
        console.log("Using Gemini...");
        return await callGemini({
            systemPrompt,
            history,
            temperature,
            maxTokens,
        });
    } catch (error) {
        console.log("Gemini failed, switching to OpenRouter...");

        try {
            return await callOpenRouter(history, systemPrompt);
        } catch (fallbackError) {
            console.error(
                "Both AI providers failed:",
                fallbackError.message
            );
            throw new Error("AI service unavailable");
        }
    }
}

/**
 * Reusable Gemini AI method
 * @param {Object} options
 * @param {String} options.prompt
 * @param {String} options.systemPrompt
 * @param {Array} options.history
 * @param {Number} options.temperature
 * @param {Number} options.maxTokens
 */

async function callGemini({
    // prompt,
    systemPrompt = "",
    history = [],
    temperature = 0.7,
    maxTokens = 80,
}) {
    try {
        const contents = [];

        // system prompt
        if (systemPrompt) {
            contents.push({
                role: "user",
                parts: [{ text: systemPrompt }],
            });
        }

        // conversation history
        history.forEach((msg) => {
            contents.push({
                role: msg.role,
                parts: [{ text: msg.content }],
            });
        });

        // new prompt
        // contents.push({
        //     role: "user",
        //     parts: [{ text: prompt }],
        // });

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
            }
        );

        const text =
            response.data?.candidates?.[0]?.content?.parts?.[0]?.text || "";

        return cleanText(text);

    } catch (error) {
        // console.error(
        //     "Gemini API Error:",
        //     error.response?.data || error.message
        // );
        throw new Error("Gemini request failed");
    }
}

async function callOpenRouter(history, systemPrompt) {

    const messages = [];

    // system prompt
    if (systemPrompt) {
        messages.push({
            role: "system",
            content: systemPrompt
        });
    }

    // history
    messages.push(...convertHistoryForOpenRouter(history));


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
            }
        }
    );
    const text =
        response.data?.choices?.[0]?.message?.content || "";
    return cleanText(text);
}

function convertHistoryForOpenRouter(history) {
    return history.map(msg => ({
        role: msg.role === "model" ? "assistant" : msg.role,
        content: msg.content
    }));
}

function cleanText(text) {
    return text
        .replace(/\\n/g, " ")   // remove newline escape
        .replace(/\\"/g, '"')   // fix escaped quotes
        .replace(/\s+/g, " ")   // remove extra spaces
        .trim();
}

module.exports = askAIBot 
