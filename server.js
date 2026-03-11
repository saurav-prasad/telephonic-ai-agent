const express = require("express");
const cors = require("cors");
const logger = require("./utils/logger");

const app = express();
const port = 3000;

// middleware
app.use(cors())
app.use(express.json())
app.use(express.urlencoded({ extended: false }))

// routes
app.use('/api', require('./controller.js'))

app.listen(port, () => {
    logger.info(`Server running on port ${port}`);
    console.log("Server running on port ", port);
});