require("dotenv").config();
const jwt = require("jsonwebtoken");
const {ACCESSTOKENSECRET} = require("../env.js");
const {fail} = require("../error.js");

const authenticateUser = (req, res, next) => {
    const token = req.header("Authorization");

    console.log("Authorization header:", token); // Log the token for debugging

    if (!token) {
        return res
            .status(401)
            .json(fail(401,"Access denied. No token provided." ,null));
    }

    console.log(token.replace("Bearer ", "")); // Log the token after removing "Bearer " for debugging

    try {
        const decoded = jwt.verify(token.replace("Bearer ", ""), ACCESSTOKENSECRET);
        req.user = decoded; // Attach user info to request
        next();
    } catch (err) {
        console.log(err);
        res.status(400).json(fail(400,"Invalid token." ,null));
    }
};

module.exports = authenticateUser;
