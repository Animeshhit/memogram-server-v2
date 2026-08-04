require("dotenv").config();
const jwt = require("jsonwebtoken");
const secretKey = process.env.ACCESS_TOKEN_SECRET;
const {fail} = require("../error.js");

const authenticateUser = (req, res, next) => {
    const token = req.header("Authorization");

    if (!token) {
        return res
            .status(401)
            .json(fail(401,"Access denied. No token provided." ,null));
    }

    try {
        const decoded = jwt.verify(token.replace("Bearer ", ""), secretKey);
        req.user = decoded; // Attach user info to request
        next();
    } catch (err) {
        res.status(400).json(fail(400,"Invalid token." ,null));
    }
};

module.exports = authenticateUser;
