
import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";

function Login() {
    const navigate = useNavigate();

    const [formData, setFormData] = useState({
        Email: "",
        Password: ""
    });

    const [message, setMessage] = useState("");
    const [loading, setLoading] = useState(false);

    const handleChange = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setMessage("");
        setLoading(true);

        try {
            const response = await api.post(
                "/auth/login",
                formData
            );

            if (response.data.status === 1) {
                const user = response.data.data;

                localStorage.setItem(
                    "token",
                    response.data.token
                );

                localStorage.setItem(
                    "user",
                    JSON.stringify(user)
                );

                // Save user ID for Board owner detection
                const userId =
                    user?._id ||
                    user?.id ||
                    user?.userId ||
                    user?.UserId;

                if (userId) {
                    localStorage.setItem(
                        "userId",
                        String(userId)
                    );
                }

                setMessage("Login successful!");

                setTimeout(() => {
                    navigate("/dashboard");
                }, 1000);

            } else {
                setMessage(
                    response.data.message || "Login failed"
                );
            }

        } catch (error) {
            setMessage(
                error.response?.data?.message ||
                "Unable to connect to server"
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="auth-container">
            <div className="auth-card">

                <h1 className="brand-title">TaskBoard</h1>

                <p className="auth-subtitle">
                    Login to your account
                </p>

                {message && (
                    <div className="auth-message">
                        {message}
                    </div>
                )}

                <form onSubmit={handleSubmit}>

                    <div className="form-group">
                        <label>Email Address</label>
                        <input
                            type="email"
                            name="Email"
                            placeholder="Enter your email"
                            value={formData.Email}
                            onChange={handleChange}
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label>Password</label>
                        <input
                            type="password"
                            name="Password"
                            placeholder="Enter your password"
                            value={formData.Password}
                            onChange={handleChange}
                            required
                        />
                    </div>

                    <button type="submit" disabled={loading}>
                        {loading ? "Logging in..." : "Login"}
                    </button>

                </form>

                <p className="auth-footer">
                    Don't have an account?{" "}
                    <Link to="/register">Register</Link>
                </p>

            </div>
        </div>
    );
}

export default Login;
