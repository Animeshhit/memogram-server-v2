const User = require("../models/users/model.js");
const {fail,ok} = require("../error.js");
const {
    hashPassword,
    comparePassword,
    generateUniqueUsername,
} = require("../utills/bcrypt.js");
const {
    registerSchema,
    loginSchema,
} = require("../validations/authValidations.js");
const {
    generateAccessToken,
    generateRefreshToken,
    decodeToken,
} = require("../utills/jwt.js");
const { ACCESSTOKENSECRET, REFRESHTOKENSECRET } = require("../env.js");

const login = async (req, res) => {
    // Validate request body using safeParse
    const validationResult = loginSchema.safeParse(req.body);

    // If validation fails, return a 400 response with error details
    if (!validationResult.success) {
        const errors = validationResult.error.errors.map((err) => err.message);
        return res.status(400).json(fail(400,"Validation Error", errors));
    }

    // Destructure validated data
    const { email, phone_number, password } = validationResult.data;

    try {
        // Ensure either email or phone number is provided
        if (!email && !phone_number) {
            return res.status(400).json(fail(400,"Either email or phone number is required for login.",null));
        }

        // Find the user by email or phone number
        const user = await User.findOne({ email });

        if (!user) {
            return res.status(400).json(fail(400,"Invalid email/phone number or password.",null));
        }

        // Compare the provided password with the stored hashed password
        const isPasswordValid = await comparePassword(password, user.password);

        if (!isPasswordValid) {
            return res.status(400).json(fail(400, "Invalid password.",null)
            );
        }

        const accessToken = generateAccessToken(user);
        const refreshToken = generateRefreshToken(user);

        res.status(200).json(ok({
            message: "Login successful!",
            access_token: accessToken,
            refresh_token: refreshToken,
            user: {
                name: user.name,
                email: user.email,
                phone_number: user.phone_number,
                profile_picture: user.profile_picture,
            },
        }));
    } catch (error) {
      
        // Handle any errors
        res.status(500).json(fail(500,"An error occurred during login: ", error));
    }
};

//register user
const register = async (req, res) => {
    try {
        console.log("Request body:", req.body); // Log the request body for debugging
        const validatedData = registerSchema.parse(req.body);
        const { email, name, phone_number, password } = validatedData;

        // Check if both email and phone number are missing
        if (!email && !phone_number) {
            return res.status(400).json(fail(400,"Either email or phone number is required for registration.",
            null));
        }

        console.log("Validated data:", validatedData); // Log the validated data for debugging

        // Check if the password is provided
        if (!password) {
            return res.status(400).json(fail(400,"Password is required.",null));
        }

        console.log("Password provided:", password); // Log the password for debugging (consider removing this in production for security reasons)

        // Check if the email or phone number is already in use
        // here we can fetch the user from redis for optimization but for now we will fetch it from the database
        const existingUser = await User.findOne({ email });

        console.log("Existing user found:", existingUser); // Log the existing user for debugging
        if (existingUser) {
            return res.status(400).json(fail(400,"A user with the provided email or phone number already exists.",null));
        }

        console.log("No existing user found, proceeding with registration."); // Log for debugging

        // Hash the password
        const hashedPassword = await hashPassword(password);

        console.log("Password hashed successfully."); // Log for debugging

        // Create a new user
        const newUser = new User({
            name,
            email: email || null, // Use null if email is not provided
            phone_number: phone_number || null, // Use null if phone number is not provided
            password: hashedPassword,
            username: generateUniqueUsername(email),
        });

        console.log("New user object created:", newUser); // Log the new user object for debugging

        // Save the user to the database
        await newUser.save();

        console.log("New user saved to the database successfully."); // Log for debugging

        const accessToken = generateAccessToken(newUser);
        const refreshToken = generateRefreshToken(newUser);


        console.log("Access and refresh tokens generated successfully."); // Log for debugging
        // Respond with success
        res.status(201).json(ok({
            message: "User registered successfully!",
            access_token: accessToken,
            refresh_token: refreshToken,
            user: {
                name: newUser.name,
                email: newUser.email,
                phone_number: newUser.phone_number,
                profile_picture: newUser.profile_picture,
            },
        }));
    } catch (error) {
        console.log(error);
        // Handle any errors
        res.status(500).json(fail(500,"An error occurred during registration: ", error));
    }
};

const signIn = async (req, res) => {
    const { token } = req.body; // Access token from body
    const refreshToken = req.headers["authorization"]?.split(" ")[1];

    try {
        if (!token) {
            return res
                .status(400)
                .json(fail(400,"Access token is required in the body" ,null));
        }

        if (!refreshToken) {
            return res.status(400).json(fail(400,"Refresh token is required in the Authorization header",null));
        }

        let decodedData = decodeToken(token, ACCESSTOKENSECRET);

        if (decodedData === "Token expired") {
            let refreshDecodedData;
            try {
                refreshDecodedData = decodeToken(
                    refreshToken,
                    REFRESHTOKENSECRET,
                );
            } catch (err) {
                return res.status(400).json(fail(400,"session expired",null ));
            }

            const userId = refreshDecodedData._id;

            const user = await User.findById(userId);

            if (!user) {
                return res.status(404).json(fail(404,"User not found" ,null));
            }

            const newAccessToken = generateAccessToken(user);

            res.status(200).json(ok({
                access_token: newAccessToken,
                user: {
                    name: user.name,
                    email: user.email,
                    phone_number: user.phone_number,
                    profile_picture: user.profile_picture,
                },
            }
            ));
        } else if (decodedData === "Invalid token") {
            return res.status(400).json(fail(400,"Invalid access token" ,null));
        }

        // If the access token is valid, return the decoded data to the user
        return res.status(200).json(ok({
            message: "Session intact",
            user: decodedData, // Include decoded data (which contains user info)
        }));
    } catch (err) {
        // Catch any errors and send a generic error response
        console.error("Unexpected error:", err);
        return res.status(500).json(fail(400,"Something went wrong" ,null));
    }
};

module.exports = { login, register, signIn };
