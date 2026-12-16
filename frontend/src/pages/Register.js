
import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";

function Register() {
    const navigate = useNavigate();

    const [formData, setFormData] = useState({
        Name: "",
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
                "/auth/register",
                formData
            );

            if (response.data.status === 1) {
                setMessage("Registration successful!");

                setFormData({
                    Name: "",
                    Email: "",
                    Password: ""
                });

                setTimeout(() => {
                    navigate("/login");
                }, 1000);
            } else {
                setMessage(response.data.message);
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
                    Create your account
                </p>

                {message && (
                    <div className="auth-message">
                        {message}
                    </div>
                )}

                <form onSubmit={handleSubmit}>

                    <div className="form-group">
                        <label>Full Name</label>
                        <input
                            type="text"
                            name="Name"
                            placeholder="Enter your full name"
                            value={formData.Name}
                            onChange={handleChange}
                            required
                        />
                    </div>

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
                            placeholder="Create password"
                            value={formData.Password}
                            onChange={handleChange}
                            minLength="6"
                            required
                        />
                    </div>

                    <button type="submit" disabled={loading}>
                        {loading ? "Creating Account..." : "Create Account"}
                    </button>

                </form>

                <p className="auth-footer">
                    Already have an account?{" "}
                    <Link to="/login">Login</Link>
                </p>

            </div>
        </div>
    );
}

export default Register;
