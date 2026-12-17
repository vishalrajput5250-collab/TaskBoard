
import React, { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";

function Dashboard() {
    const navigate = useNavigate();

    const [stats, setStats] = useState({
        totalBoards: 0,
        totalTasks: 0,
        todoTasks: 0,
        inProgressTasks: 0,
        completedTasks: 0,
        highPriorityTasks: 0,
        myAssignedTasks: 0
    });

    const [boards, setBoards] = useState([]);
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState("");

    const user = JSON.parse(localStorage.getItem("user") || "null");

    const getConfig = () => ({
        headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`
        }
    });

    const fetchDashboard = useCallback(async () => {
        try {
            const [statsResponse, boardsResponse] = await Promise.all([
                api.get("/dashboard/stats", getConfig()),
                api.get("/boards", getConfig())
            ]);

            if (statsResponse.data.status === 1) {
                setStats(statsResponse.data.data);
            }

            if (boardsResponse.data.status === 1) {
                setBoards(boardsResponse.data.data || []);
            }

        } catch (error) {
            setMessage(
                error.response?.data?.message ||
                "Unable to load dashboard"
            );
        } finally {
            setLoading(false);
        }

    }, []);

    useEffect(() => {
    if (!localStorage.getItem("token")) {
        navigate("/login");
        return;
    }

    fetchDashboard();
}, [navigate, fetchDashboard]);

    const handleDeleteBoard = async (boardId) => {
        const confirmDelete = window.confirm(
            "Are you sure you want to delete this board? All tasks and comments will also be deleted."
        );

        if (!confirmDelete) return;

        try {
            const response = await api.delete(
                `/boards/delete/${boardId}`,
                getConfig()
            );

            if (response.data.status === 1) {
                setMessage("Board deleted successfully!");
                await fetchDashboard();
            } else {
                setMessage(response.data.message || "Board deletion failed");
            }

        } catch (error) {
            setMessage(
                error.response?.data?.message ||
                "Unable to delete board"
            );
        }
    };


    const handleLogout = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        navigate("/login");
    };

    if (loading) {
        return <div className="dashboard-loading">
            Loading Dashboard...
        </div>;
    }

    return (
        <div className="dashboard-container">

            <header className="dashboard-header">
                <div>
                    <h1>TaskBoard</h1>
                    <p>Kanban Task Management System</p>
                </div>

                <div className="dashboard-user">
                    <span>{user?.Name || "User"}</span>
                    <button onClick={handleLogout}>Logout</button>
                </div>
            </header>

            <main className="dashboard-content">

                <div className="welcome-section">
                    <h2>Welcome, {user?.Name || "User"}!</h2>
                    <p>Manage your projects and tasks.</p>
                </div>

                {message && (
                    <p className="dashboard-message">{message}</p>
                )}

                <div className="dashboard-actions">
                    <button onClick={() => navigate("/create-board")}>
                        + Create New Board
                    </button>
                </div>

                <h3 className="section-title">Dashboard Overview</h3>

                <div className="stats-grid">
                    <div className="stat-card">
                        <h4>Total Boards</h4>
                        <h2>{stats.totalBoards}</h2>
                    </div>

                    <div className="stat-card">
                        <h4>Total Tasks</h4>
                        <h2>{stats.totalTasks}</h2>
                    </div>

                    <div className="stat-card">
                        <h4>To Do</h4>
                        <h2>{stats.todoTasks}</h2>
                    </div>

                    <div className="stat-card">
                        <h4>In Progress</h4>
                        <h2>{stats.inProgressTasks}</h2>
                    </div>

                    <div className="stat-card">
                        <h4>Completed</h4>
                        <h2>{stats.completedTasks}</h2>
                    </div>

                    <div className="stat-card">
                        <h4>High Priority</h4>
                        <h2>{stats.highPriorityTasks}</h2>
                    </div>

                    <div className="stat-card">
                        <h4>My Assigned Tasks</h4>
                        <h2>{stats.myAssignedTasks}</h2>
                    </div>
                </div>

                <h3 className="section-title boards-heading">
                    My Boards
                </h3>

                <div className="boards-grid">
                    {boards.length > 0 ? (
                        boards.map((board) => (
                            <div className="board-card" key={board._id}>

                                <h3>{board.Name}</h3>

                                <p>
                                    {board.Description ||
                                        "No description available"}
                                </p>

                                <div className="board-card-footer">
                                    <span>
                                        {board.Columns?.length || 0} Columns
                                    </span>

                                    <button
                                        onClick={() =>
                                            navigate(`/board/${board._id}`)
                                        }
                                    >
                                        Open Board
                                    </button>

                                    {(
                                        board.Owner?._id === user?._id ||
                                        board.Owner === user?._id
                                    ) && (
                                            <button
                                                className="delete-board-button"
                                                onClick={() =>
                                                    handleDeleteBoard(board._id)
                                                }
                                            >
                                                Delete Board
                                            </button>
                                        )}
                                </div>

                            </div>
                        ))
                    ) : (
                        <div className="empty-boards">
                            <h3>No Boards Found</h3>
                            <p>Create your first board to get started.</p>
                        </div>
                    )}
                </div>

            </main>
        </div>
    );
}

export default Dashboard;
