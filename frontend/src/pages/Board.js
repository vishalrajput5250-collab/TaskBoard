
import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../services/api";

function Board() {
    const { boardId } = useParams();
    const navigate = useNavigate();

    const [board, setBoard] = useState(null);
    const [columns, setColumns] = useState([]);
    const [tasks, setTasks] = useState([]);

    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState("");

    const [showForm, setShowForm] = useState(false);

    const [formData, setFormData] = useState({
        Title: "",
        Description: "",
        Priority: "Medium"
    });

    // Common API configuration
    const getConfig = () => ({
        headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`
        }
    });

    // Fetch Board Details
    useEffect(() => {
        const fetchBoard = async () => {
            const token = localStorage.getItem("token");

            if (!token) {
                navigate("/login");
                return;
            }

            try {
                const response = await api.get(
                    `/boards/details/${boardId}`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`
                        }
                    }
                );

                if (response.data.status !== 1) {
                    setMessage(
                        response.data.message || "Unable to load board"
                    );
                    return;
                }

                const result = response.data.data || {};

                const boardData =
                    result.board ||
                    result.Board ||
                    result;

                const columnData =
                    result.columns ||
                    result.Columns ||
                    boardData.columns ||
                    boardData.Columns ||
                    [];

                let taskData =
                    result.tasks ||
                    result.Tasks ||
                    [];

                // Read tasks grouped inside columns if necessary
                if (taskData.length === 0) {
                    taskData = columnData.flatMap((column) =>
                        (column.tasks || column.Tasks || []).map((task) => ({
                            ...task,
                            ColumnId: task.ColumnId || column._id
                        }))
                    );
                }

                setBoard(boardData);
                setColumns(columnData);
                setTasks(taskData);

            } catch (error) {
                console.error("Board Error:", error);

                setMessage(
                    error.response?.data?.message ||
                    "Unable to load board"
                );

            } finally {
                setLoading(false);
            }
        };

        fetchBoard();

    }, [boardId, navigate]);

    // Form Input Change
    const handleChange = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value
        });
    };

    // Create New Task
    const handleCreateTask = async (e) => {
        e.preventDefault();

        if (columns.length === 0) {
            setMessage("No columns available in this board.");
            return;
        }

        try {
            const response = await api.post(
                "/tasks/create",
                {
                    ...formData,
                    BoardId: boardId,
                    ColumnId: columns[0]._id
                },
                getConfig()
            );

            if (response.data.status === 1) {
                setFormData({
                    Title: "",
                    Description: "",
                    Priority: "Medium"
                });

                setShowForm(false);
                await refreshBoard();

                setMessage("Task created successfully!");

            } else {
                setMessage(
                    response.data.message || "Task creation failed"
                );
            }

        } catch (error) {
            console.error("Create Task Error:", error);

            setMessage(
                error.response?.data?.message ||
                "Unable to create task"
            );
        }
    };

    // Refresh Board Data
    const refreshBoard = async () => {
        try {
            const response = await api.get(
                `/boards/details/${boardId}`,
                getConfig()
            );

            if (response.data.status === 1) {
                const result = response.data.data || {};

                const boardData =
                    result.board ||
                    result.Board ||
                    result;

                const columnData =
                    result.columns ||
                    result.Columns ||
                    boardData.columns ||
                    boardData.Columns ||
                    [];

                let taskData =
                    result.tasks ||
                    result.Tasks ||
                    [];

                if (taskData.length === 0) {
                    taskData = columnData.flatMap((column) =>
                        (column.tasks || column.Tasks || []).map((task) => ({
                            ...task,
                            ColumnId: task.ColumnId || column._id
                        }))
                    );
                }

                setBoard(boardData);
                setColumns(columnData);
                setTasks(taskData);
            }

        } catch (error) {
            console.error("Refresh Board Error:", error);
        }
    };

    // Move Task
    const handleMoveTask = async (taskId, columnId) => {
        try {
            const response = await api.put(
                `/tasks/move/${taskId}`,
                {
                    ColumnId: columnId
                },
                getConfig()
            );

            if (response.data.status === 1) {
                await refreshBoard();
                setMessage("Task moved successfully!");
            } else {
                setMessage(
                    response.data.message || "Unable to move task"
                );
            }

        } catch (error) {
            console.error("Move Task Error:", error);

            setMessage(
                error.response?.data?.message ||
                "Unable to move task"
            );
        }
    };

    

    // Loading Screen
    if (loading) {
        return (
            <div className="dashboard-loading">
                Loading Board...
            </div>
        );
    }

    // Board Not Found
    if (!board) {
        return (
            <div className="dashboard-content">
                <p className="dashboard-message">
                    {message || "Board not found"}
                </p>

                <button onClick={() => navigate("/dashboard")}>
                    Back to Dashboard
                </button>
            </div>
        );
    }

    // Main Board UI
    return (
        <div className="board-page">

            <header className="board-header">

                <div>
                    <h1>
                        {board.Name || board.name || "TaskBoard"}
                    </h1>

                    <p>
                        {board.Description ||
                            board.description ||
                            "Manage your tasks"}
                    </p>
                </div>

                <button onClick={() => navigate("/dashboard")}>
                    Back to Dashboard
                </button>

            </header>

            <main className="board-content">

                <div className="board-toolbar">

                    <h2>My Tasks</h2>

                    <button onClick={() => setShowForm(!showForm)}>
                        {showForm ? "Close Form" : "+ Add Task"}
                    </button>

                </div>

                {message && (
                    <p className="board-message">
                        {message}
                    </p>
                )}

                {/* Create Task Form */}
                {showForm && (
                    <form
                        className="task-form"
                        onSubmit={handleCreateTask}
                    >

                        <input
                            type="text"
                            name="Title"
                            placeholder="Enter task title"
                            value={formData.Title}
                            onChange={handleChange}
                            required
                        />

                        <textarea
                            name="Description"
                            placeholder="Enter task description"
                            value={formData.Description}
                            onChange={handleChange}
                            rows="3"
                        />

                        <select
                            name="Priority"
                            value={formData.Priority}
                            onChange={handleChange}
                        >
                            <option value="Low">
                                Low Priority
                            </option>

                            <option value="Medium">
                                Medium Priority
                            </option>

                            <option value="High">
                                High Priority
                            </option>
                        </select>

                        <button type="submit">
                            Save Task
                        </button>

                    </form>
                )}

                {/* Kanban Columns */}
                <div className="kanban-columns">

                    {columns.map((column) => {

                        const columnTasks = tasks.filter((task) => {

                            const taskColumnId =
                                task.ColumnId?._id ||
                                task.ColumnId ||
                                task.columnId;

                            return (
                                String(taskColumnId) ===
                                String(column._id)
                            );
                        });

                        return (
                            <section
                                className="kanban-column"
                                key={column._id}
                            >

                                <div className="kanban-column-header">

                                    <h3>
                                        {column.Name || column.name}
                                    </h3>

                                    <span>
                                        {columnTasks.length}
                                    </span>

                                </div>

                                {columnTasks.length > 0 ? (

                                    columnTasks.map((task) => (

                                        <div
                                            className="task-card"
                                            key={task._id}
                                        >

                                            <h4>
                                                {task.Title || task.title}
                                            </h4>

                                            <p>
                                                {task.Description ||
                                                    task.description ||
                                                    "No description"}
                                            </p>

                                            <span
                                                className={`priority ${
                                                    (
                                                        task.Priority ||
                                                        task.priority ||
                                                        "Medium"
                                                    ).toLowerCase()
                                                }`}
                                            >
                                                {task.Priority ||
                                                    task.priority ||
                                                    "Medium"}
                                            </span>

                                            <label>
                                                Move Task:
                                            </label>

                                            <select
                                                value={column._id}
                                                onChange={(e) =>
                                                    handleMoveTask(
                                                        task._id,
                                                        e.target.value
                                                    )
                                                }
                                            >

                                                {columns.map((option) => (

                                                    <option
                                                        key={option._id}
                                                        value={option._id}
                                                    >
                                                        {option.Name ||
                                                            option.name}
                                                    </option>

                                                ))}

                                            </select>

                                        </div>

                                    ))

                                ) : (

                                    <p className="empty-column">
                                        No tasks yet
                                    </p>

                                )}

                            </section>
                        );
                    })}

                </div>

            </main>
        </div>
    );
}

export default Board;
