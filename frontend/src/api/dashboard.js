export async function fetchDashboard(token) {
    const headers = {};
    if (token) {
        headers["Authorization"] = `Bearer ${token}`;
    }
    const res = await fetch("/api/dashboard", {
        headers
    });
    if (!res.ok) {
        throw new Error("Failed to fetch dashboard data");
    }
    return res.json();
}
