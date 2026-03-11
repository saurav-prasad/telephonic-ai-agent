const express = require('express')
const { VoiceResponse } = require("twilio").twiml;
const askAI = require("./callai.js")
const callGemini = require("./callgemini.js")
const logger = require("./utils/logger");

require('dotenv').config()

const ACCOUNT_SID = process.env.ACCOUNT_SID
const AUTH_TOKEN = process.env.AUTH_TOKEN
const NGROK_URL = "https://804d-103-5-135-110.ngrok-free.app"

const client = require("twilio")(ACCOUNT_SID, AUTH_TOKEN);
const geminiPromptHistory = []
const callMemory = {}

const router = express.Router()

/**
 * Test AI endpoint
 */
router.post("/callai", async (req, res) => {
    let success = true;

    try {

        const prompt = req.body.prompt

        logger.info(`[/callai] User prompt received: ${prompt}`)

        geminiPromptHistory.push(
            { role: "user", content: prompt },
        )

        const response = await callGemini({
            systemPrompt: "You are a friendly AI phone assistant speaking on a phone call. Keep responses with human touch short and natural.",
            prompt: prompt,
            history: geminiPromptHistory,
        });

        geminiPromptHistory.push(
            { role: "model", content: response },
        )

        logger.info(`[/callai] AI response generated: ${response}`)

        res.send({
            success,
            message: "Processed successfully",
            data: response
        });

    } catch (error) {

        success = false

        logger.error(`[/callai] Error occurred`, error)

        res.status(500).send({
            success,
            message: "Internal server error occurred",
            data: error
        })
    }
});


/**
 * Initiate phone call
 */
router.post("/callme", async (req, res) => {
    let success = true;

    try {

        logger.info(`[/callme] Initiating call to +919064007452`)

        const result = await client.calls.create({
            url: `${NGROK_URL}/api/voice`,
            to: "+919064007452",
            from: "+13376074547",
            statusCallback: `${NGROK_URL}/api/call-ended`,
            statusCallbackEvent: ["completed"]
        });

        logger.info(`[/callme] Call created successfully. SID: ${result.sid}`)

        res.send({
            success: true,
            callSid: result.sid
        })

    } catch (error) {

        success = false

        logger.error(`[/callme] Call initiation failed`, error)

        res.status(500).send({
            success,
            message: "Internal server error occurred",
            data: error
        })
    }
});


/**
 * Process user speech
 */
router.post("/process", async (req, res) => {
    let success = true;

    try {

        const speech = req.body.SpeechResult;
        const callSid = req.body.CallSid;

        logger.info(`[/process] Incoming speech event. CallSid: ${callSid}`)

        if (!callMemory[callSid]) {
            callMemory[callSid] = [];
            logger.info(`[/process] Created new call memory for ${callSid}`)
        }

        const history = callMemory[callSid];

        if (!speech) {

            logger.warn(`[/process] No speech detected for CallSid: ${callSid}`)

            const twiml = new VoiceResponse();
            twiml.say("Sorry, I didn't catch that. Could you repeat?");
            twiml.redirect("/api/voice");

            res.type("text/xml");
            return res.send(twiml.toString());
        }

        logger.info(`[/process] User said: ${speech}`)

        history.push({
            role: "user",
            content: speech
        });

        const response = await callGemini({
            systemPrompt:
                "You are a friendly AI phone assistant. Keep responses short (1–20 sentences), natural, and conversational.",
            history
        });

        history.push({
            role: "model",
            content: response
        });

        if (history.length > 10) {
            history.splice(0, history.length - 10);
        }

        logger.info(`[/process] AI response for ${callSid}: ${response}`)

        const twiml = new VoiceResponse();

        twiml.say(
            { voice: "Polly.Joanna" },
            response
        );

        twiml.redirect("/api/voice");

        res.type("text/xml");
        res.send(twiml.toString());

    } catch (error) {

        success = false

        logger.error(`[/process] Error processing speech`, error)

        res.status(500).send({
            success,
            message: "Internal server error occurred",
            data: error
        })
    }
});


/**
 * Voice entry point
 */
router.post("/voice", async (req, res) => {
    let success = true;

    try {

        const callSid = req.body.CallSid;

        logger.info(`[/voice] Voice webhook triggered. CallSid: ${callSid}`)

        const twiml = new VoiceResponse();

        if (!callMemory[callSid]) {

            logger.info(`[/voice] New call detected. Initializing memory for ${callSid}`)

            callMemory[callSid] = [];
            twiml.say("Hello Saurav. I am your AI assistant.");
        }

        twiml.gather({
            input: "speech",
            action: "/api/process",
            method: "POST",
            speechTimeout: "auto"
        });

        res.type("text/xml");
        res.send(twiml.toString());

    } catch (error) {

        success = false

        logger.error(`[/voice] Voice webhook failed`, error)

        res.status(500).send({
            success,
            message: "Internal server error occurred",
            data: error
        })
    }
});


/**
 * Call ended cleanup
 */
router.post("/call-ended", (req, res) => {

    const callSid = req.body.CallSid;

    logger.info(`[/call-ended] Call completed. Cleaning memory for ${callSid}`)

    delete callMemory[callSid];

    res.send("memory cleared");
});

module.exports = router