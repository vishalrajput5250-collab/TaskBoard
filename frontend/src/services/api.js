
import axios from "axios";

const api = axios.create({
    baseURL: "https://taskboard-backend-2-c8fb.onrender.com/api",
    headers: {
        "Content-Type": "application/json"
    }
});

export default api;
