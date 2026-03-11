const express = require("express");
const cors = require("cors");
const logger = require("./utils/logger");

const app = express();
const port = 3000;

// ======================
// Middlewares
// ======================

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: false }));


// ======================
// Request Logging Middleware
// ======================

app.use((req, res, next) => {

    const start = Date.now();

    logger.info(`[REQUEST] ${req.method} ${req.originalUrl} - IP: ${req.ip}`);

    res.on("finish", () => {

        const duration = Date.now() - start;

        logger.info(
            `[RESPONSE] ${req.method} ${req.originalUrl} ${res.statusCode} - ${duration}ms`
        );
    });

    next();
});


// ======================
// Routes
// ======================

app.use('/api', require('./controller.js'));


// ======================
// Global Error Handler
// ======================

app.use((err, req, res, next) => {

    logger.error(`[SERVER ERROR] ${err.message}`, err);

    res.status(500).json({
        success: false,
        message: "Internal Server Error"
    });

});


// ======================
// Start Server
// ======================

app.listen(port, () => {

    logger.info(`Server running on port ${port}`);

});