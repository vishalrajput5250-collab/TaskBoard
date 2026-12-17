
import React, { useEffect, useState, useCallback } from "react";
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
    const [editingTaskId, setEditingTaskId] = useState(null);

    const [formData, setFormData] = useState({
        Title: "",
        Description: "",
        Priority: "Medium"
    });

    const getConfig = useCallback(() => ({
        headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`
        }
    }), []);

    const loadBoardData = useCallback(async () => {
        const response = await api.get(
            `/boards/details/${boardId}`,
            getConfig()
        );

        if (response.data.status !== 1) {
            throw new Error(response.data.message || "Unable to load board");
        }

        const result = response.data.data || {};
        const boardData = result.board || result.Board || result;

        const columnData =
            result.columns ||
            result.Columns ||
            boardData.columns ||
            boardData.Columns ||
            [];

        let taskData = result.tasks || result.Tasks || [];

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
    }, [boardId, getConfig]);

    useEffect(() => {
        const fetchBoard = async () => {
            if (!localStorage.getItem("token")) {
                navigate("/login");
                return;
            }

            try {
                await loadBoardData();
            } catch (error) {
                console.error("Board Error:", error);
                setMessage(
                    error.response?.data?.message ||
                    error.message ||
                    "Unable to load board"
                );
            } finally {
                setLoading(false);
            }
        };

        fetchBoard();
    }, [boardId, navigate, loadBoardData]);

    const refreshBoard = async () => {
        try {
            await loadBoardData();
        } catch (error) {
            console.error("Refresh Error:", error);
            setMessage("Unable to refresh board");
        }
    };

    const handleChange = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value
        });
    };

    const resetForm = () => {
        setFormData({
            Title: "",
            Description: "",
            Priority: "Medium"
        });
        setEditingTaskId(null);
        setShowForm(false);
    };

    // CREATE TASK
    const handleCreateTask = async (e) => {
        e.preventDefault();

        if (!columns.length) {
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
                resetForm();
                await refreshBoard();
                setMessage("Task created successfully!");
            } else {
                setMessage(response.data.message || "Task creation failed");
            }
        } catch (error) {
            setMessage(
                error.response?.data?.message || "Unable to create task"
            );
        }
    };

    // OPEN EDIT FORM
    const handleEditClick = (task) => {
        setEditingTaskId(task._id);

        setFormData({
            Title: task.Title || task.title || "",
            Description: task.Description || task.description || "",
            Priority: task.Priority || task.priority || "Medium"
        });

        setShowForm(true);
        setMessage("");
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    // UPDATE TASK
    const handleUpdateTask = async (e) => {
        e.preventDefault();

        try {
            const response = await api.put(
                `/tasks/update/${editingTaskId}`,
                formData,
                getConfig()
            );

            if (response.data.status === 1) {
                resetForm();
                await refreshBoard();
                setMessage("Task updated successfully!");
            } else {
                setMessage(response.data.message || "Task update failed");
            }
        } catch (error) {
            setMessage(
                error.response?.data?.message || "Unable to update task"
            );
        }
    };

    // DELETE TASK
    const handleDeleteTask = async (taskId) => {
        const confirmed = window.confirm(
            "Are you sure you want to delete this task?"
        );

        if (!confirmed) return;

        try {
            const response = await api.delete(
                `/tasks/delete/${taskId}`,
                getConfig()
            );

            if (response.data.status === 1) {
                await refreshBoard();
                setMessage("Task deleted successfully!");
            } else {
                setMessage(response.data.message || "Task deletion failed");
            }
        } catch (error) {
            setMessage(
                error.response?.data?.message || "Unable to delete task"
            );
        }
    };

    // MOVE TASK
    const handleMoveTask = async (taskId, columnId) => {
        try {
            const response = await api.put(
                `/tasks/move/${taskId}`,
                { ColumnId: columnId },
                getConfig()
            );

            if (response.data.status === 1) {
                await refreshBoard();
                setMessage("Task moved successfully!");
            } else {
                setMessage(response.data.message || "Unable to move task");
            }
        } catch (error) {
            setMessage(
                error.response?.data?.message || "Unable to move task"
            );
        }
    };

    if (loading) {
        return <div className="dashboard-loading">Loading Board...</div>;
    }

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

    return (
        <div className="board-page">
            <header className="board-header">
                <div>
                    <h1>{board.Name || board.name || "TaskBoard"}</h1>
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

                    <button
                        onClick={() => {
                            if (showForm) {
                                resetForm();
                            } else {
                                setEditingTaskId(null);
                                setFormData({
                                    Title: "",
                                    Description: "",
                                    Priority: "Medium"
                                });
                                setShowForm(true);
                            }
                        }}
                    >
                        {showForm ? "Close Form" : "+ Add Task"}
                    </button>
                </div>

                {message && (
                    <p className="board-message">{message}</p>
                )}

                {showForm && (
                    <form
                        className="task-form"
                        onSubmit={
                            editingTaskId
                                ? handleUpdateTask
                                : handleCreateTask
                        }
                    >
                        <h3>
                            {editingTaskId ? "Edit Task" : "Create New Task"}
                        </h3>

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
                            <option value="Low">Low Priority</option>
                            <option value="Medium">Medium Priority</option>
                            <option value="High">High Priority</option>
                        </select>

                        <button type="submit">
                            {editingTaskId ? "Update Task" : "Save Task"}
                        </button>

                        <button type="button" onClick={resetForm}>
                            Cancel
                        </button>
                    </form>
                )}

                <div className="kanban-columns">
                    {columns.map((column) => {
                        const columnTasks = tasks.filter((task) => {
                            const taskColumnId =
                                task.ColumnId?._id ||
                                task.ColumnId ||
                                task.columnId;

                            return String(taskColumnId) === String(column._id);
                        });

                        return (
                            <section
                                className="kanban-column"
                                key={column._id}
                            >
                                <div className="kanban-column-header">
                                    <h3>{column.Name || column.name}</h3>
                                    <span>{columnTasks.length}</span>
                                </div>

                                {columnTasks.length > 0 ? (
                                    columnTasks.map((task) => {
                                        const priority =
                                            task.Priority ||
                                            task.priority ||
                                            "Medium";

                                        return (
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
                                                    className={`priority ${priority.toLowerCase()}`}
                                                >
                                                    {priority}
                                                </span>

                                                <div className="task-actions">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            handleEditClick(task)
                                                        }
                                                    >
                                                        Edit
                                                    </button>

                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            handleDeleteTask(task._id)
                                                        }
                                                    >
                                                        Delete
                                                    </button>
                                                </div>

                                                <label>Move Task:</label>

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
                                        );
                                    })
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
