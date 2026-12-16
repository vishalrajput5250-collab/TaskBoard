
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
    {
        Name: {
            type: String,
            required: true,
            trim: true
        },

        Email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },

        Password: {
            type: String,
            required: true
        }
    },
    {
        timestamps: true
    }
);

const userModel = mongoose.model("User", userSchema);

module.exports = userModel;
