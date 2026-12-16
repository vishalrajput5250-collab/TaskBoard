
import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../services/api";

function CreateBoard() {
    const navigate = useNavigate();

    const [formData, setFormData] = useState({
        Name: "",
        Description: ""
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

        const token = localStorage.getItem("token");

        if (!token) {
            navigate("/login");
            return;
        }

        setLoading(true);
        setMessage("");

        try {
            const response = await api.post(
                "/boards/create",
                formData,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            if (response.data.status === 1) {
                setMessage("Board created successfully!");

                setTimeout(() => {
                    navigate("/dashboard");
                }, 1000);
            } else {
                setMessage(response.data.message);
            }

        } catch (error) {
            setMessage(
                error.response?.data?.message ||
                "Unable to create board"
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="create-board-container">
            <div className="create-board-card">

                <h1>Create New Board</h1>

                <p className="create-board-subtitle">
                    Organize your projects and tasks.
                </p>

                {message && (
                    <div className="auth-message">
                        {message}
                    </div>
                )}

                <form onSubmit={handleSubmit}>

                    <div className="form-group">
                        <label>Board Name</label>

                        <input
                            type="text"
                            name="Name"
                            placeholder="Enter board name"
                            value={formData.Name}
                            onChange={handleChange}
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label>Description</label>

                        <textarea
                            name="Description"
                            placeholder="Enter board description"
                            value={formData.Description}
                            onChange={handleChange}
                            rows="4"
                        />
                    </div>

                    <button type="submit" disabled={loading}>
                        {loading ? "Creating..." : "Create Board"}
                    </button>

                </form>

                <Link className="back-link" to="/dashboard">
                    Back to Dashboard
                </Link>

            </div>
        </div>
    );
}

export default CreateBoard;
