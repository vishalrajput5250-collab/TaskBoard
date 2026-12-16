
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const userModel = require("../models/userModel");

const router = express.Router();

// REGISTER API
router.post("/register", async (req, res) => {
    try {
        const { Name, Email, Password } = req.body;

        if (!Name || !Email || !Password) {
            return res.status(400).json({
                status: 0,
                message: "All fields are required"
            });
        }

        if (Password.length < 6) {
            return res.status(400).json({
                status: 0,
                message: "Password must be at least 6 characters"
            });
        }

        const existingUser = await userModel.findOne({
            Email: Email.trim().toLowerCase()
        });

        if (existingUser) {
            return res.status(409).json({
                status: 0,
                message: "Email already registered"
            });
        }

        const hashedPassword = await bcrypt.hash(Password, 10);

        const newUser = new userModel({
            Name,
            Email,
            Password: hashedPassword
        });

        await newUser.save();

        return res.status(201).json({
            status: 1,
            message: "Registration successful"
        });

    } catch (error) {
        console.error("Register Error:", error);

        return res.status(500).json({
            status: 0,
            message: "Registration failed"
        });
    }
});


// LOGIN API
router.post("/login", async (req, res) => {
    try {
        const { Email, Password } = req.body;

        if (!Email || !Password) {
            return res.status(400).json({
                status: 0,
                message: "Email and Password are required"
            });
        }

        const user = await userModel.findOne({
            Email: Email.trim().toLowerCase()
        });

        if (!user) {
            return res.status(401).json({
                status: 0,
                message: "Invalid email or password"
            });
        }

        const isPasswordCorrect = await bcrypt.compare(
            Password,
            user.Password
        );

        if (!isPasswordCorrect) {
            return res.status(401).json({
                status: 0,
                message: "Invalid email or password"
            });
        }

        const token = jwt.sign(
            {
                userId: user._id
            },
            process.env.JWT_SECRET,
            {
                expiresIn: "7d"
            }
        );

        return res.status(200).json({
            status: 1,
            message: "Login successful",
            token,
            data: {
                _id: user._id,
                Name: user.Name,
                Email: user.Email
            }
        });

    } catch (error) {
        console.error("Login Error:", error);

        return res.status(500).json({
            status: 0,
            message: "Login failed"
        });
    }
});



module.exports = router;
